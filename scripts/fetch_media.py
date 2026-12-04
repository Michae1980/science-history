#!/usr/bin/env python3
"""Fetch verified public-domain portraits and historical plates from Wikimedia Commons."""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MEDIA_DIR = ROOT / "prototype" / "assets" / "media"
USER_AGENT = "PhysicsHistoryWorkbench/1.0 (local-educational-archive; contact: local)"

ASSETS = [
    # Scientists (10 portraits; Hooke uses brk-micrographia-cork.png)
    {
        "filename": "sci-copernicus.jpg",
        "candidates": ["Nikolaus Kopernikus.jpg"],
        "credit": "托伦市政厅藏肖像（约 1580），公有领域（Wikimedia Commons）",
    },
    {
        "filename": "sci-tycho.jpg",
        "candidates": ["Tycho Brahe.JPG"],
        "credit": "Eduard Ender 绘第谷肖像，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "sci-gilbert.jpg",
        "candidates": ["William Gilbert.jpg"],
        "credit": "威廉·吉尔伯特历史肖像，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "sci-kepler.jpg",
        "candidates": ["Johannes Kepler Uffizien.jpg", "Johann Kepler by Justus Susterman.gif"],
        "credit": "约翰内斯·开普勒历史肖像，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "sci-galileo.jpg",
        "candidates": [
            "Justus Sustermans - Portrait of Galileo Galilei, 1636.jpg",
            "Justus Sustermans - Portrait of Galileo Galilei (Uffizi).jpg",
        ],
        "credit": "Justus Sustermans 绘伽利略肖像（1636），公有领域（Wikimedia Commons）",
    },
    {
        "filename": "sci-torricelli.jpg",
        "candidates": [
            "Evangelista Torricelli by Lorenzo Lippi (circa 1647, Galleria Silvano Lodi & Due).jpg",
            "Torricelli-3.jpg",
        ],
        "credit": "Lorenzo Lippi 绘托里拆利肖像（约 1647），公有领域（Wikimedia Commons）",
    },
    {
        "filename": "sci-pascal.jpg",
        "candidates": [
            "Blaise Pascal Versailles.JPG",
            "Portrait of Blaise Pascal MET MM2253.jpg",
        ],
        "credit": "布莱兹·帕斯卡历史肖像，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "sci-huygens.jpg",
        "candidates": [
            "Caspar Netscher - Christiaan Huygens, the astronomer, 1671.jpg",
            "Caspar Netscher - Christiaan Huygens, the astronomer, 1671 (cropped).jpg",
        ],
        "credit": "Caspar Netscher 绘惠更斯肖像（1671），公有领域（Wikimedia Commons）",
    },
    {
        "filename": "sci-boyle.jpg",
        "candidates": [
            "Robert Boyle by Johann Kerseboom.jpg",
            "The Shannon Portrait of the Hon Robert Boyle.jpg",
        ],
        "credit": "Johann Kerseboom 绘罗伯特·波义耳肖像，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "sci-newton.jpg",
        "candidates": [
            "GodfreyKneller-IsaacNewton-1689.jpg",
            "Portrait of Sir Isaac Newton, 1689.jpg",
        ],
        "credit": "Godfrey Kneller 绘牛顿肖像（1689），公有领域（Wikimedia Commons）",
    },
    # Breakthrough title pages & historical plates (11 items)
    {
        "filename": "brk-de-revolutionibus.jpg",
        "candidates": [
            "De revolutionibus orbium coelestium (Nuremberg Johann Petreius 1543) title page.jpg",
            "De revolutionibus 1543.png",
        ],
        "credit": "《天体运行论》1543 年纽伦堡初版扉页，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "brk-tycho-quadrant.jpg",
        "candidates": [
            "Tycho-Brahe-Mural-Quadrant.jpg",
            "Brahe Uraniborg 1598.jpg",
        ],
        "credit": "第谷《新天文学仪器》墙象限仪历史版画，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "brk-de-magnete.jpg",
        "candidates": ["Gilbert De Magnete Illo103.jpg"],
        "credit": "吉尔伯特《论磁石》（1600）原著插图，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "brk-astronomia-nova.jpg",
        "candidates": [
            "Astronomia Nova Title Page.jpg",
            "Astronomia Nova.jpg",
        ],
        "credit": "开普勒《新天文学》（1609）初版扉页，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "brk-sidereus-nuncius.jpg",
        "candidates": [
            "Sidereus Nuncius 1610.Galileo.jpg",
            "Houghton IC6.G1333.610sa - Sidereus nuncius.jpg",
        ],
        "credit": "伽利略《星际信使》（1610）初版扉页，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "brk-two-new-sciences.jpg",
        "candidates": [
            "Galileo Galilei, Discorsi e Dimostrazioni Matematiche Intorno a Due Nuove Scienze.jpg",
            "Galilei - Discorsi e dimostrazioni matematiche intorno a due nuove scienze - 1638 (page 176 crop).png",
        ],
        "credit": "伽利略《关于两门新科学的谈话》（1638）原版插图/扉页，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "brk-magdeburg.jpg",
        "candidates": [
            "Magdeburg.jpg",
            "Magdeburg Hemispheres by Otto von Guericke (1654).jpg",
        ],
        "credit": "盖里克马德堡半球真空实验历史铜版画，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "brk-huygens-clock.jpg",
        "candidates": [
            "Huygens horologium.jpg",
            "Christiaan Huygens Clock and Horologii Oscillatorii.jpg",
        ],
        "credit": "惠更斯《摆钟论》（1673）摆钟机械结构版画，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "brk-sceptical-chymist.jpg",
        "candidates": ["Sceptical chymist 1661 Boyle Title page AQ18 (3).jpg"],
        "credit": "波义耳《怀疑的化学家》（1661）初版扉页，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "brk-micrographia-cork.png",
        "candidates": [
            "Cork Micrographia Hooke.png",
            "RobertHookeMicrographia1665.jpg",
        ],
        "credit": "胡克《显微图谱》（1665）软木细胞铜版画，公有领域（Wikimedia Commons）",
    },
    {
        "filename": "brk-principia-title.png",
        "candidates": [
            "Newton's Principia title page.png",
            "Newton - Principia (1687), title, p. 5, cropped.jpg",
        ],
        "credit": "牛顿《自然哲学的数学原理》（1687）初版扉页，公有领域（Wikimedia Commons）",
    },
]


def is_valid_image(data: bytes) -> bool:
    if len(data) < 2048:
        return False
    return data.startswith(b"\xff\xd8\xff") or data.startswith(b"\x89PNG\r\n\x1a\n")


def fetch_commons_url(commons_title: str) -> str | None:
    params = urllib.parse.urlencode(
        {
            "action": "query",
            "titles": f"File:{commons_title}",
            "prop": "imageinfo",
            "iiprop": "url",
            "iiurlwidth": "480",
            "format": "json",
        }
    )
    api_url = f"https://commons.wikimedia.org/w/api.php?{params}"
    req = urllib.request.Request(api_url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=20) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    pages = payload.get("query", {}).get("pages", {})
    for page in pages.values():
        infos = page.get("imageinfo")
        if infos:
            return infos[0].get("thumburl") or infos[0].get("url")
    return None


def download_bytes(url: str) -> bytes:
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=30) as resp:
                return resp.read()
        except urllib.error.HTTPError as err:
            if err.code == 429 and attempt < 3:
                wait_s = int(err.headers.get("Retry-After") or (4 * (attempt + 1)))
                time.sleep(wait_s)
                continue
            raise
    raise RuntimeError("Exceeded retries")


def main() -> None:
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    manifest: list[dict] = []
    failed: list[str] = []

    for item in ASSETS:
        fname = item["filename"]
        out_path = MEDIA_DIR / fname
        if out_path.exists() and is_valid_image(out_path.read_bytes()):
            manifest.append(
                {
                    "filename": fname,
                    "commons_file": item["candidates"][0],
                    "credit": item["credit"],
                    "bytes": out_path.stat().st_size,
                    "status": "cached",
                }
            )
            print(f"[SKIP] {fname} (cached)")
            continue

        downloaded = False
        for cand in item["candidates"]:
            try:
                img_url = fetch_commons_url(cand)
                if not img_url:
                    continue
                time.sleep(2.2)
                raw = download_bytes(img_url)
                if not is_valid_image(raw):
                    continue
                out_path.write_bytes(raw)
                manifest.append(
                    {
                        "filename": fname,
                        "commons_file": cand,
                        "url": img_url,
                        "credit": item["credit"],
                        "bytes": len(raw),
                        "status": "downloaded",
                    }
                )
                print(f"[OK]   {fname} <- {cand} ({len(raw)} bytes)")
                downloaded = True
                time.sleep(2.2)
                break
            except Exception as exc:
                print(f"[WARN] {fname} candidate '{cand}' failed: {exc}")
                time.sleep(3.0)
        if not downloaded:
            failed.append(fname)

    (MEDIA_DIR / "MANIFEST.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"完成: {len(manifest)}/{len(ASSETS)} 成功, 失败 {len(failed)}: {failed}")
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
