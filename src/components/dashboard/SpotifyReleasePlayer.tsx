const SPOTIFY_RESOURCE_PATH = /^(track|album|playlist|episode|show)\/([A-Za-z0-9]{22})$/;
const BARE_SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;

function resolveSpotifyEmbed(value: string): { path: string; type: string } | null {
  const trimmed = value.trim();
  const pathMatch = SPOTIFY_RESOURCE_PATH.exec(trimmed);
  if (pathMatch) {
    return { path: `${pathMatch[1]}/${pathMatch[2]}`, type: pathMatch[1] };
  }
  if (BARE_SPOTIFY_ID.test(trimmed)) {
    return { path: `track/${trimmed}`, type: "track" };
  }
  return null;
}

export function SpotifyReleasePlayer({ trackId }: { trackId: string }) {
  const embed = resolveSpotifyEmbed(trackId);
  if (!embed) return null;

  const height = embed.type === "album" || embed.type === "playlist" ? 352 : 152;

  return (
    <div style={{ marginTop: 18 }}>
      <p style={{ color: "#86efac", fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", marginBottom: 8 }}>ALSO STREAM ON SPOTIFY</p>
      <iframe
        title="KAIA release on Spotify"
        src={`https://open.spotify.com/embed/${embed.path}?utm_source=generator`}
        width="100%"
        height={height}
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
        style={{ border: 0, borderRadius: 12 }}
      />
      <p style={{ color: "#94a3b8", fontSize: 11, marginTop: 8 }}>Spotify playback is included for listening; streaming points are tracked through the YouTube player above.</p>
    </div>
  );
}
