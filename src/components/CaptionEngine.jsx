import { useState, useRef, useCallback, useEffect } from 'react';
import { Sparkles, Loader2, RefreshCw, AlertTriangle } from 'lucide-react';
import MediaUploader from './MediaUploader';
import CaptionControls from './CaptionControls';
import CaptionResults from './CaptionResults';
import EmailDelivery from './EmailDelivery';
import { api } from '../api';

export default function CaptionEngine() {
  const [product, setProduct] = useState('');
  const [audience, setAudience] = useState('');
  const [goal, setGoal] = useState('');
  const [language, setLanguage] = useState('English');
  const [health, setHealth] = useState(null);
  const [contentType, setContentType] = useState('post');
  const [media, setMedia] = useState([]);
  const [platform, setPlatform] = useState('Instagram');
  const [tone, setTone] = useState('Witty');
  const [length, setLength] = useState('medium');
  const [includeHashtags, setIncludeHashtags] = useState(true);
  const [includeEmoji, setIncludeEmoji] = useState(true);
  const [deliverySource, setDeliverySource] = useState(null);
  const [entryId, setEntryId] = useState(null);
  const [captions, setCaptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef(null);

  useEffect(() => {
    const check = () => api.health().then(setHealth).catch(() => setHealth({ n8n: false }));
    check();
    const timer = setInterval(check, 15000);
    return () => { clearInterval(timer); abortRef.current?.abort(); };
  }, []);

  const handleMedia = useCallback((files) => {
    abortRef.current?.abort();
    setLoading(false);
    setMedia(files);
    setError('');
    setCaptions([]);
    setDeliverySource(null);
    setEntryId(null);
  }, []);

  const generate = async () => {
    if (!media.length && !product.trim()) {
      setError('Upload your content or describe your post first.');
      return;
    }

    // Abort any in-flight request
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');
    setCaptions([]);
    setDeliverySource(null);
    setEntryId(null);

    try {
      const payload = {
        contentType,
        media: media.map(({ base64, mediaType, fileName }) => ({ base64, mediaType, fileName })),
        platform,
        tone,
        length,
        includeHashtags,
        includeEmoji,
        product, audience, goal, language,
      };
      const data = await api.generate(payload, controller.signal);

      // Don't update if this request was aborted
      if (!controller.signal.aborted) {
        setCaptions(data.captions);
        setEntryId(data.entryId);
        setDeliverySource({ ...payload, media });
      }
    } catch (err) {
      if (err.name !== 'AbortError' && !controller.signal.aborted) {
        setError(err.message || 'Something went wrong. Try again.');
      }
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  };

  const ready = contentType === 'carousel' ? media.length >= 2 : contentType === 'video' ? media.length === 1 : media.length === 1 || !!product.trim();

  const handleRegenerate = () => {
    generate();
  };

  return (
    <div className="caption-engine">
      <header className="engine-header">
        <div className="status-line">
          <span className="status-dot" />
          <span className="status-text" role="status">{health === null ? "CHECKING CONNECTION…" : health.n8n ? "N8N: CONNECTED" : "N8N: OFFLINE"}</span>
        </div>
        <h1>CAPTION ENGINE</h1>
        <p className="tagline">Start with a post, carousel or video. Turn your idea into four ready-to-post captions.</p>
      </header>

      <div className="engine-grid">
        <section className="panel input-panel">
          <div className="panel-label">
            <span>INPUT_01</span>
            <span className="panel-tag">CONTENT SOURCE</span>
          </div>

          <fieldset disabled={loading} className="caption-fields">
          <div className="control-block">
            <span className="control-label">CONTENT FORMAT</span>
            <div className="chip-row" role="group" aria-label="Content format">
              {['post', 'carousel', 'video'].map(type => <button type="button" key={type} className={`chip ${contentType === type ? 'selected' : ''}`} aria-pressed={contentType === type} onClick={() => { setContentType(type); handleMedia([]); }}>{type[0].toUpperCase() + type.slice(1)}</button>)}
            </div>
          </div>
          <MediaUploader key={contentType} contentType={contentType} media={media} onChange={handleMedia} disabled={loading} />
          <div className="brief-fields">
            <label htmlFor="product">PRODUCT / CONTEXT <span>Optional with uploaded content</span></label>
            <textarea id="product" dir="auto" value={product} onChange={e => setProduct(e.target.value)} maxLength={2000} placeholder="What are we posting about? / احكي لنا عن المنتج" rows={3} />
            <label htmlFor="audience">AUDIENCE</label>
            <input id="audience" dir="auto" value={audience} onChange={e => setAudience(e.target.value)} maxLength={2000} placeholder="Who is this for?" />
            <label htmlFor="goal">GOAL / CALL TO ACTION</label>
            <input id="goal" dir="auto" value={goal} onChange={e => setGoal(e.target.value)} maxLength={2000} placeholder="e.g. Explore the collection" />
            <label htmlFor="language">CAPTION LANGUAGE</label>
            <select id="language" value={language} onChange={e => setLanguage(e.target.value)}>
              <option>English</option><option value="Arabic">العربية</option><option value="Bilingual">Arabic + English</option>
            </select>
          </div>

          <CaptionControls
            platform={platform} setPlatform={setPlatform}
            tone={tone} setTone={setTone}
            length={length} setLength={setLength}
            includeHashtags={includeHashtags} setIncludeHashtags={setIncludeHashtags}
            includeEmoji={includeEmoji} setIncludeEmoji={setIncludeEmoji}
          />

          </fieldset>

          {error && (
            <div className="error-panel" role="alert">
              <AlertTriangle size={14} /> ERROR — {error}
            </div>
          )}

          <button className="generate-btn" onClick={generate} disabled={loading || !ready}>
            {loading ? (
              <><Loader2 size={16} className="spin" /> ANALYZING CONTENT…</>
            ) : (
              <><Sparkles size={16} /> GENERATE CAPTIONS</>
            )}
          </button>
          {loading && <button className="ghost-btn cancel-btn" onClick={() => { abortRef.current?.abort(); setLoading(false); }}>Cancel</button>}
          <p className="generation-note">Your brief and uploaded content are sent through your local n8n workflow to Google Gemini. Captions are saved locally. Email is sent only when you use Send by email.</p>
        </section>

        <section className="panel output-panel">
          <div className="panel-label">
            <span>OUTPUT_LOG</span>
            {captions.length > 0 && !loading && (
              <button className="ghost-btn" onClick={handleRegenerate}>
                <RefreshCw size={12} /> Regenerate
              </button>
            )}
          </div>

          <CaptionResults
            captions={captions}
            loading={loading}
            onRegenerate={handleRegenerate}
          />
          {captions.length > 0 && entryId && deliverySource && !loading && <EmailDelivery key={entryId} captions={captions} entryId={entryId} source={deliverySource} />}
        </section>
      </div>
    </div>
  );
}
