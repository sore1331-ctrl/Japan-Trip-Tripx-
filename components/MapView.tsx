"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Place } from "@/lib/types";

interface Props {
  places: Place[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** When set, tapping the map reports coordinates (used to place new pins). */
  onMapClick?: ((lat: number, lng: number) => void) | null;
}

const TOKYO_CENTER: L.LatLngExpression = [35.69, 139.73];

export default function MapView({ places, selectedId, onSelect, onMapClick }: Props) {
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

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    const points: L.LatLngExpression[] = [];
    for (const place of places) {
      if (place.latitude == null || place.longitude == null) continue;
      const selected = place.id === selectedId;
      const marker = L.circleMarker([place.latitude, place.longitude], {
        radius: selected ? 11 : 8,
        color: "#ffffff",
        weight: 2,
        fillColor: selected ? "#c2410c" : "#f97316",
        fillOpacity: 1,
      }).addTo(layer);
      marker.bindTooltip(place.name, { direction: "top", offset: [0, -10] });
      marker.on("click", () => onSelectRef.current?.(place.id));
      points.push([place.latitude, place.longitude]);
    }

    if (points.length > 0 && !didFitRef.current) {
      map.fitBounds(L.latLngBounds(points).pad(0.25));
      didFitRef.current = true;
    }
  }, [places, selectedId]);

  // Pan to the selected place
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const place = places.find((p) => p.id === selectedId);
    if (place && place.latitude != null && place.longitude != null) {
      map.panTo([place.latitude, place.longitude]);
    }
  }, [selectedId, places]);

  return (
    <div
      ref={containerRef}
      className={`z-0 h-64 w-full rounded-3xl border border-orange-100/80 shadow-lg shadow-orange-900/5 dark:border-white/10 md:h-80 lg:h-full lg:min-h-96 ${
        onMapClick ? "cursor-crosshair" : ""
      }`}
    />
  );
}
