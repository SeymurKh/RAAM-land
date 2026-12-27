"use client";

import { useEffect, useState } from "react";
import { RadioForm } from "@/components/RadioForm";
import type { MediaItem, RadioPayload } from "@/types/content";

export default function AdminRadioPage() {
  const [radio, setRadio] = useState<RadioPayload | null>(null);
  const [media, setMedia] = useState<MediaItem[]>([]);

  useEffect(() => {
    Promise.all([
      fetch("/api/radio").then((response) => response.json()),
      fetch("/api/media?limit=50").then((response) => response.json()),
    ]).then(([radioData, mediaData]) => {
      setRadio(radioData as RadioPayload);
      setMedia((mediaData.items ?? []) as MediaItem[]);
    });
  }, []);

  if (!radio) {
    return <p className="text-stone-400">Loading...</p>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold uppercase tracking-normal">
        Live Radio
      </h1>
      <RadioForm radio={radio} media={media} onSaved={setRadio} />
    </div>
  );
}
