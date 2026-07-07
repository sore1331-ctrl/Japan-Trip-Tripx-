"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Store } from "@/lib/types";

interface Props {
  stores: Store[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** When set, tapping the map reports coordinates (used to place new stores). */
  onMapClick?: ((lat: number, lng: number) => void) | null;
}

const TOKYO_CENTER: L.LatLngExpression = [35.69, 139.73];

export default function MapView({ stores, selectedId, onSelect, onMapClick }: Props) {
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
    for (const store of stores) {
      if (store.latitude == null || store.longitude == null) continue;
      const selected = store.id === selectedId;
      const marker = L.circleMarker([store.latitude, store.longitude], {
        radius: selected ? 11 : 8,
        color: "#ffffff",
        weight: 2,
        fillColor: selected ? "#9f1239" : "#e11d48",
        fillOpacity: 1,
      }).addTo(layer);
      marker.bindTooltip(store.name, { direction: "top", offset: [0, -10] });
      marker.on("click", () => onSelectRef.current?.(store.id));
      points.push([store.latitude, store.longitude]);
    }

    if (points.length > 0 && !didFitRef.current) {
      map.fitBounds(L.latLngBounds(points).pad(0.25));
      didFitRef.current = true;
    }
  }, [stores, selectedId]);

  // Pan to the selected store
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const store = stores.find((s) => s.id === selectedId);
    if (store && store.latitude != null && store.longitude != null) {
      map.panTo([store.latitude, store.longitude]);
    }
  }, [selectedId, stores]);

  return (
    <div
      ref={containerRef}
      className={`z-0 h-64 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 md:h-80 ${
        onMapClick ? "cursor-crosshair" : ""
      }`}
    />
  );
}
