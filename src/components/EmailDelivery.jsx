import { useState, useRef } from 'react';
import { Mail, Check, Loader2 } from 'lucide-react';
import { api } from '../api';

export default function EmailDelivery({ captions, entryId, source }) {
  const [recipient, setRecipient] = useState('');
  const [subject, setSubject] = useState(`${source.platform} ${source.contentType || "post"} — caption and content`);
  const [captionIndex, setCaptionIndex] = useState(0);
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');
  const requestId = useRef(crypto.randomUUID());
  const inFlight = useRef(false);
  const change = setter => event => {
    setter(event.target.value);
    setStatus('idle'); setMessage(''); requestId.current = crypto.randomUUID();
  };
  const send = async event => {
    event.preventDefault();
    if (inFlight.current || status === 'sent' || status === 'uncertain') return;
    inFlight.current = true;
    setStatus('sending'); setMessage('');
    try {
      const result = await api.sendEmail({ recipient, subject, captionIndex: Number(captionIndex), entryId, source, requestId: requestId.current });
      setStatus('sent'); setMessage(`Gmail confirmed sending to ${result.recipient}.`);
    } catch (error) {
      setStatus('uncertain'); setMessage(error.message);
    } finally { inFlight.current = false; }
  };
  const chosen = captions[Number(captionIndex)];
  return (
    <form className="email-delivery" onSubmit={send}>
      <h2><Mail size={19} /> Send caption + content</h2>
      <p>Choose the recipient and review your package. This uses the Gmail account connected in n8n.</p>
      <fieldset disabled={status === 'sending'} className="caption-fields brief-fields">
        <label htmlFor="email-recipient">RECIPIENT EMAIL</label>
        <input id="email-recipient" type="email" value={recipient} onChange={change(setRecipient)} placeholder="client@example.com" maxLength={254} required />
        <label htmlFor="email-subject">SUBJECT</label>
        <input id="email-subject" value={subject} onChange={change(setSubject)} maxLength={180} required />
        <label htmlFor="email-caption">CAPTION TO SEND</label>
        <select id="email-caption" value={captionIndex} onChange={change(setCaptionIndex)}>
          {captions.map((_, index) => <option key={index} value={index}>Caption {index + 1}</option>)}
        </select>
        <div className="email-preview">
          <p dir="auto">{chosen.text}</p>
          {!!chosen.hashtags?.length && <p dir="auto">{chosen.hashtags.map(h => `#${h}`).join(' ')}</p>}
          {!!source.media?.length && <div className="email-media">{source.media.map((file, index) => <div key={index}>
            {file.mediaType.startsWith('video/') ? <video src={file.preview} controls preload="metadata" aria-label="Video included in this email" /> : <img src={file.preview} alt={`Source ${index + 1} included in this email`} />}
            <small>{index + 1}. {file.fileName}</small>
          </div>)}</div>}
          <small>{source.media?.length ? `${source.media.length} original file(s) attached in this order.` : 'Attachment: caption-and-brief.txt'}</small>
          {source.product && <p dir="auto"><strong>Brief: </strong>{source.product}</p>}
        </div>
        <button type="submit" className="generate-btn" disabled={status === 'sent' || status === 'uncertain'}>
          {status === 'sending' ? <><Loader2 size={16} className="spin" /> SENDING…</> : status === 'sent' ? <><Check size={16} /> SENT</> : <><Mail size={16} /> SEND BY EMAIL</>}
        </button>
      </fieldset>
      {message && <p className={status === 'sent' ? 'email-success' : 'error-panel'} role="status">{message}</p>}
      {(status === 'uncertain' || status === 'sent') && <button className="ghost-btn" type="button" onClick={() => { requestId.current = crypto.randomUUID(); setStatus('idle'); setMessage(''); }}>Prepare another email</button>}
      <p className="generation-note">Only the selected caption and the content used to generate it are sent. You can edit the address, subject or caption to prepare a new email.</p>
    </form>
  );
}
