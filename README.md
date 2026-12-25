# dholera

Savarra: a scroll-driven landing page for a fictional safari-lodge investment.

The page is in `index.html` (inline CSS and JS) plus three self-hosted fonts in `assets/fonts/`.
There is no build step. Serve the folder over HTTP, because fonts and WebGL textures need an origin
(the enquiry form only works on Vercel):

```bash
python3 -m http.server 8000
```

Images and clips load from the Higgsfield CDN, and GSAP and Lenis from jsDelivr, so the page needs a network connection.

## Enquiry form

"Consultation" and "Invest in Savarra" open a form asking for name, email and budget range. It posts to
`api/enquiry.mjs`, a Vercel Function with no dependencies that emails the enquiry through [Resend](https://resend.com).
The budget ranges live only in `index.html`.

Set these in the Vercel project (Settings, Environment Variables), then redeploy:

| Name | Value |
|---|---|
| `RESEND_API_KEY` | A Resend key with sending access only. Mark it Sensitive. |
| `ENQUIRY_TO` | The inbox that receives enquiries |
| `ENQUIRY_FROM` | The sender, such as `Savarra <hello@yourdomain.com>`, on a domain verified in Resend |

Until all three are set, the form tells visitors that nothing was sent.

The function does not limit how often one visitor can post. Before launch, add a rate limit rule for `/api/enquiry`
in the project's Vercel Firewall.

Run the tests with:

```bash
node --test
```
