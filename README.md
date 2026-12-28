# Caption Engine

A local AI caption studio by **Omar Abdullah**. Upload a post, an ordered carousel or a video, generate four caption alternatives, then review one caption and its original content before sending it by email.

![Caption Engine video input and Arabic results](docs/preview.jpg)

## Features

- **Post:** one JPG, PNG or WebP image, or a written brief without media.
- **Carousel:** 2–10 images with previews, removal and ordering controls. Four caption alternatives describe the complete sequence.
- **Video:** one MP4 or WebM clip with a playable preview and native video input to Gemini.
- **10 MB combined media limit.** Short clips are recommended.
- English, Arabic or bilingual captions, with platform, tone, length, hashtag and emoji controls.
- Local sign-in and account-specific caption history.
- Separate email review: one recipient, selected caption, subject and ordered original attachments.
- Duplicate request tracking; email is not automatically retried or sent during caption generation.

## Architecture

```text
React / Vite → Express → n8n generation webhook → Google Gemini
                    ↓
                  SQLite

Reviewed email → Express → separate n8n email webhook → Gmail
```

The Express server listens on `127.0.0.1`. This repository is a **local application**, not a public hosted demo. GitHub Pages cannot run its backend or n8n workflows.

## Run locally

Requirements: Node.js 22, npm, n8n, a Gemini API credential and a Gmail OAuth credential for optional email delivery. The workflow templates were exported from n8n 2.6.4 and may require adjustments on other versions.

1. Clone this repository and run `npm ci`.
2. Copy `.env.example` to `.env`.
3. Set `JWT_SECRET` to a private random value of at least 32 characters. A password manager can generate one. Never commit the resulting `.env`.
4. Start n8n locally at `http://127.0.0.1:5678` and import [workflows/web.json](workflows/web.json). Select your Google Gemini credential on **Generate four captions** and publish the workflow. Set `N8N_WEBHOOK_URL` to its production URL.
5. For email, import [workflows/email.json](workflows/email.json). Change the webhook path to a new private value, select your Gmail OAuth credential on **Send chosen email**, and publish. Put its production URL in `N8N_EMAIL_WEBHOOK_URL`. No credentials are included in either template.
6. Run `npm run build`, then `npm start`.
7. Open **http://localhost:3001**, create a local account and generate captions.

The database is created automatically. Original media remain in the current browser session; saved history contains caption results and file metadata, not source media. Refreshing or leaving the page may require reuploading media for email delivery.

For frontend development, use `npm run dev:all`. The Windows launcher `Start Caption Engine.cmd` is provided for the owner's existing Docker container named `omar-n8n-local`; other setups should use the manual steps above or adapt the launcher.

## Email and data handling

Generating captions sends the brief and media to Google Gemini through n8n. Sending email is an explicit separate action. A Gmail message ID confirms provider acceptance, not arrival in the recipient's inbox. If delivery is uncertain, check Gmail Sent before preparing another request.

Keep `.env`, account databases, private webhook paths, OAuth credentials and real client content out of Git. Configure n8n execution retention for the data you process. This local prototype needs further authentication, rate limiting, deployment and privacy work before public hosting.

## Verification

```sh
npm test
npm run build
```

**16 automated tests** cover authentication, account isolation, history, media validation and limits, carousel order, native video requests, output validation, attachment order and duplicate-send handling. GitHub Actions runs the tests and frontend build on pushes and pull requests without real Google credentials.

Live checks returned four carousel captions and four Arabic captions for a silent synthetic video. Browser checks covered upload, reorder, video preview, results and mobile layout. The owner confirmed Gmail delivery after reconnecting Google. Updated multi-file email packages were checked structurally and with simulated mail; no additional real email was sent during these checks.

These checks verify workflow behavior, not caption quality or factual accuracy. Review generated copy before use. Gemini quotas and expired Google authorization may interrupt requests.

## Project documents

- [Presentation — 9 slides](docs/project-presentation.pptx)
- [Bilingual report — 2 pages](docs/project-report.docx)
- [Portfolio case study](https://omar-abdullah2004.github.io/#work)

## ملخص بالعربية

يساعد المشروع على توليد أربعة اقتراحات كابشن من منشور أو كاروسيل مرتب أو فيديو. يختار المستخدم اللغة والنبرة، ثم يراجع النتيجة قبل نسخها أو إرسالها مع المحتوى الأصلي بالبريد. يعمل التطبيق محليًا، بينما يعتمد التحليل والإرسال على خدمات Google. الحد الإجمالي للمرفقات 10 ميغابايت، وتبقى مراجعة المحتوى مسؤولية المستخدم.
