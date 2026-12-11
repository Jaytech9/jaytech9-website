# Festive Season Sale 2026/27 (20% off)

Christmas & New Year promotion for JayTech9: one design, exported for social media and print.
Style follows the reference in `reference/` (emerald green, red curled-paper panel, gold, pine).

| File | Use it for |
| --- | --- |
| `exports/jaytech9-festive-sale-post-1080x1350.png` | Instagram / Facebook / LinkedIn post, WhatsApp |
| `exports/jaytech9-festive-sale-story-1080x1920.png` | WhatsApp status, Instagram / Facebook story, TikTok |
| `exports/jaytech9-festive-sale-A4-print.pdf` | Printing (A4, full colour, no margins) |
| `flyer.html` | The design itself (open in Chrome: `?size=post`, `?size=story`, `?size=a4`) |
| `assets/` | Logo, photos and font used by the design |

## The offer (as printed)

- **20% off all services** · code **XMAS20**
- Valid **1 Dec 2026 – 7 Jan 2027**, on new orders confirmed (70% deposit paid) in that time
- Call / WhatsApp +233 50 618 1501 · jaytech9.com · @jaytech9.9

The website shows the same offer when the **Christmas 2026** season is switched on in
CRM → Festive seasons (use 20% and code XMAS20 there too, so they match).

## Changing the words or dates

1. Open `flyer.html` in a text editor and change the `W` block near the bottom (and `SERVICES` for the cards).
2. Make the files again:

```bash
cd marketing/2026-12-festive-sale
pip install playwright && python -m playwright install chromium   # first time only
python export.py
```

PNGs are made at 2× (2160×2700 and 2160×3840 pixels) so they stay sharp on phones.
