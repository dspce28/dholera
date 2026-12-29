# dholera

A scroll-driven landing page for Vibrant Valley, a farmhouse and resort project near Velavadar, Gujarat.
The words, the card photos and the blackbuck come from https://www.thevibrantvalley.com/.

The page is in `index.html` (inline CSS and JS) plus three self-hosted fonts in `assets/fonts/`.
There is no build step. Serve the folder over HTTP, because fonts and WebGL textures need an origin
(the enquiry form only works on Vercel):

```bash
python3 -m http.server 8000
```

Photos load from thevibrantvalley.com, other images and clips from the Higgsfield CDN, and GSAP and Lenis from jsDelivr, so the page needs a network connection.

## Enquiry form

The two "Book site visit" buttons open a form asking for name, email and what the visitor is interested in. It posts to
`api/enquiry.mjs`, a Vercel Function with no dependencies that emails the enquiry through [Resend](https://resend.com).
The choices live only in `index.html`.

Set these in the Vercel project (Settings, Environment Variables), then redeploy:

| Name | Value |
|---|---|
| `RESEND_API_KEY` | A Resend key with sending access only. Mark it Sensitive. |
| `ENQUIRY_TO` | The inbox that receives enquiries |
| `ENQUIRY_FROM` | The sender, such as `Vibrant Valley <hello@yourdomain.com>`, on a domain verified in Resend |

Until all three are set, the form tells visitors that nothing was sent and gives the phone number.

The function does not limit how often one visitor can post. Before launch, add a rate limit rule for `/api/enquiry`
in the project's Vercel Firewall.

Run the tests with:

```bash
node --test
```
