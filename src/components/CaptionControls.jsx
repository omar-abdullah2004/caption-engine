import { Instagram, Twitter, Linkedin, Facebook, Music2, Hash, Smile } from 'lucide-react';

const PLATFORMS = [
  { id: 'Instagram', label: 'Instagram', icon: Instagram },
  { id: 'X / Twitter', label: 'X / Twitter', icon: Twitter },
  { id: 'LinkedIn', label: 'LinkedIn', icon: Linkedin },
  { id: 'TikTok', label: 'TikTok', icon: Music2 },
  { id: 'Facebook', label: 'Facebook', icon: Facebook },
];

const TONES = ['Witty', 'Minimal', 'Heartfelt', 'Professional', 'Hype', 'Storyteller'];

const LENGTHS = [
  { id: 'short', label: 'Short' },
  { id: 'medium', label: 'Medium' },
  { id: 'long', label: 'Long' },
];

export { PLATFORMS, TONES, LENGTHS };

export default function CaptionControls({
  platform, setPlatform,
  tone, setTone,
  length, setLength,
  includeHashtags, setIncludeHashtags,
  includeEmoji, setIncludeEmoji,
}) {
  return (
    <>
      <div className="control-block">
        <label className="control-label">TARGET PLATFORM</label>
        <div className="chip-row">
          {PLATFORMS.map((p) => {
            const Icon = p.icon;
            return (
              <button key={p.id} className={`chip ${platform === p.id ? 'selected' : ''}`} onClick={() => setPlatform(p.id)}>
                <Icon size={14} /> {p.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="control-block">
        <label className="control-label">VOICE PROFILE</label>
        <div className="chip-row">
          {TONES.map((t) => (
            <button key={t} className={`chip ${tone === t ? 'selected' : ''}`} onClick={() => setTone(t)}>{t}</button>
          ))}
        </div>
      </div>

      <div className="control-row">
        <div className="control-block">
          <label className="control-label">OUTPUT LENGTH</label>
          <div className="chip-row">
            {LENGTHS.map((l) => (
              <button key={l.id} className={`chip ${length === l.id ? 'selected' : ''}`} onClick={() => setLength(l.id)}>{l.label}</button>
            ))}
          </div>
        </div>
        <div className="control-block">
          <label className="control-label">MODIFIERS</label>
          <div className="chip-row">
            <button className={`chip toggle ${includeHashtags ? 'active' : ''}`} onClick={() => setIncludeHashtags((v) => !v)}>
              <Hash size={13} /> Hashtags
            </button>
            <button className={`chip toggle ${includeEmoji ? 'active' : ''}`} onClick={() => setIncludeEmoji((v) => !v)}>
              <Smile size={13} /> Emoji
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
