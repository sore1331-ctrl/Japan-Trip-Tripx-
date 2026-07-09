"use client";

import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Place } from "@/lib/types";

export interface MapPin {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  /** Short text drawn inside the pin, e.g. the stop number for a day */
  label?: string;
  color?: string;
}

interface Props {
  places: Place[];
  /** When set, overrides places as the markers to draw (numbered/coloured). */
  pins?: MapPin[] | null;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** When set, tapping the map reports coordinates (used to place new pins). */
  onMapClick?: ((lat: number, lng: number) => void) | null;
}

const TOKYO_CENTER: L.LatLngExpression = [35.69, 139.73];

export default function MapView({
  places,
  pins,
  selectedId,
  onSelect,
  onMapClick,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const didFitRef = useRef(false);

  // Keep latest callbacks without re-initialising the map
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current).setView(TOKYO_CENTER, 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
    map.on("click", (e: L.LeafletMouseEvent) => {
      onMapClickRef.current?.(e.latlng.lat, e.latlng.lng);
    });
    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
    };
  }, []);

  const effectivePins: MapPin[] = useMemo(
    () =>
      pins ??
      places
        .filter((p) => p.latitude != null && p.longitude != null)
        .map((p) => ({
          id: p.id,
          name: p.name,
          latitude: p.latitude!,
          longitude: p.longitude!,
        })),
    [pins, places]
  );

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    const points: L.LatLngExpression[] = [];
    for (const pin of effectivePins) {
      const selected = pin.id === selectedId;
      const color = pin.color ?? (selected ? "#c2410c" : "#f97316");
      let marker: L.Marker | L.CircleMarker;
      if (pin.label) {
        const size = selected ? 26 : 22;
        marker = L.marker([pin.latitude, pin.longitude], {
          icon: L.divIcon({
            className: "",
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
            html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgb(0 0 0 / .35);color:#fff;font:600 11px/1 system-ui;display:flex;align-items:center;justify-content:center;">${pin.label}</div>`,
          }),
        }).addTo(layer);
      } else {
        marker = L.circleMarker([pin.latitude, pin.longitude], {
          radius: selected ? 11 : 8,
          color: "#ffffff",
          weight: 2,
          fillColor: color,
          fillOpacity: 1,
        }).addTo(layer);
      }
      marker.bindTooltip(pin.name, { direction: "top", offset: [0, -10] });
      marker.on("click", () => onSelectRef.current?.(pin.id));
      points.push([pin.latitude, pin.longitude]);
    }

    if (points.length > 0 && !didFitRef.current) {
      map.fitBounds(L.latLngBounds(points).pad(0.25));
      didFitRef.current = true;
    }
  }, [effectivePins, selectedId]);

  // Pan to the selected pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const pin = effectivePins.find((p) => p.id === selectedId);
    if (pin) map.panTo([pin.latitude, pin.longitude]);
  }, [selectedId, effectivePins]);

  return (
    <div
      ref={containerRef}
      className={`z-0 h-64 w-full rounded-3xl border border-orange-100/80 shadow-lg shadow-orange-900/5 dark:border-white/10 md:h-80 lg:h-full lg:min-h-96 ${
        onMapClick ? "cursor-crosshair" : ""
      }`}
    />
  );
}
