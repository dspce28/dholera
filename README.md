# dholera

Savarra: a scroll-driven landing page for a fictional safari-lodge investment.

Everything is in `index.html` (inline CSS and JS) plus three self-hosted fonts in `assets/fonts/`.
There is no build step. Serve the folder over HTTP, because fonts and WebGL textures need an origin:

```bash
python3 -m http.server 8000
```

Images and clips load from the Higgsfield CDN, and GSAP and Lenis from jsDelivr, so the page needs a network connection.

## Enquiry form

"Consultation" and "Invest in Savarra" open a form asking for name, email and budget range. Set `data-endpoint`
on the form in `index.html` to an https URL that accepts a JSON POST and answers 2xx (with CORS allowed for the
site). Until then, the form tells visitors that nothing was sent.
