from pathlib import Path
import hashlib
import json
import os
import re
import shutil
import subprocess
import zipfile
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
RELEASE = Path(os.environ.get("BERRIES_RELEASE_DIR", ROOT / "release"))
OUTPUT = ROOT / os.environ.get("BERRIES_RELEASE_NAME", "berries_base.zip")
MANIFEST = Path(os.environ.get("BERRIES_RELEASE_MANIFEST", ROOT / "berries_build_manifest.json"))

RUNTIME_FILES = [
    "index.html",
    "styles.css",
    "manifest.webmanifest",
    "src/site/fullscreen.js",
    "assets/map-digits.css",
    "vendor/phaser.min.js",
    "vendor/PHASER_LICENSE.md",
    "src/lifecycle.js",
    "src/i18n/manager.js",
    "src/i18n/ru.js",
    "src/campaign.js",
    "src/gameplay_cycle_3_core.js",
    "src/wild_berries_core.js",
    "src/wild_berries_runtime.js",
    "src/onboarding.js",
    "src/optimized-images.js",
    "src/vertical_slice.js",
    "src/runtime_stable_v10.js",
    "src/platform/platform.js",
    "src/platform/local.js",
]

# Only used when selected explicitly by the production index. Never glob art
# folders: drafts, layered originals, contact sheets and review renders remain out.
ROUTE_RUNTIME = "src/route-map.js"
ROUTE_PREFIX = "assets/web/map/route-v1/"
ROUTE_ASSETS = [ROUTE_PREFIX + name for name in [
    "map-border.webp", "map-ice.webp", "map-valley.webp",
    "map-magic.webp", "map-wildwood.webp",
    "map-node-locked.webp", "map-node-available.webp", "map-node-completed.webp",
    "chest-wooden-closed.webp", "chest-wooden-open.webp", "chest-wooden-atlas.webp", "chest-wooden.json",
    "chest-royal-closed.webp", "chest-royal-open.webp", "chest-royal-atlas.webp", "chest-royal.json",
    "chest-gold-closed.webp", "chest-gold-open.webp", "chest-gold-atlas.webp", "chest-gold.json",
    "reward-frame.webp",
]]
class EntryLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "script" and d.get("src"):
            self.links.append(d["src"])
        elif tag == "link" and d.get("href"):
            self.links.append(d["href"])

def entry_links(text):
    p = EntryLinks()
    p.feed(text)
    result = []
    for url in p.links:
        u = urlsplit(url)
        path = unquote(u.path)
        if u.scheme or u.netloc or path.startswith("/") or ".." in path.split("/"):
            raise ValueError(f"offline build has unsupported entry dependency {url}")
        result.append(path)
    return result

ENTRY = (ROOT / "index.html").read_text(encoding="utf-8")
INDEX_REFS = entry_links(ENTRY)
if ROUTE_RUNTIME in INDEX_REFS:
    RUNTIME_FILES.append(ROUTE_RUNTIME)

ASSET_FILES = [
    "assets/map/chaos_gate.webp",
    "assets/map/chaos_cloud.webp",
    "assets/map/chaos_chest.webp",
    "assets/map/modes/map_wild.webp",
    "assets/backgrounds/background_game_wild.webp",
    "assets/backgrounds/background_game_forest.jpg",
    "assets/backgrounds/background_title_forest.jpg",
    "assets/map/map_forest_background.jpg",
    "assets/map/map_header_levels.png",
    "assets/berries/berry_blackberry.png",
    "assets/berries/berry_blueberry.png",
    "assets/berries/berry_cloudberry.png",
    "assets/berries/berry_gooseberry.png",
    "assets/berries/berry_raspberry.png",
    "assets/berries/berry_strawberry.png",
    "assets/blockers/blocker_ice_1.png",
    "assets/blockers/blocker_ice_2.png",
    "assets/blockers/blocker_roots.png",
    "assets/blockers/goal_acorn.png",
    "assets/boosters/booster_fan.png",
    "assets/boosters/booster_hammer.png",
    "assets/boosters/booster_shuffle.png",
    "assets/characters/king/king_celebrate.png",
    "assets/characters/king/king_idle.png",
    "assets/characters/king/king_point.png",
    "assets/characters/king/king_sad.png",
    "assets/specials/special_bomb.png",
    "assets/specials/special_line_h.png",
    "assets/specials/special_line_v.png",
    "assets/specials/special_rainbow.png",
    "assets/ui/buttons/button_wood.png",
    "assets/ui/buttons/button_royal_family_soon.png",
    "assets/ui/decor/hero_stump_forest.png",
    "assets/ui/buttons/level_completed5.png",
    "assets/ui/buttons/level_completed7.png",
    "assets/ui/buttons/level_current7.png",
    "assets/ui/icons/ui_back.png",
    "assets/ui/icons/ui_coin.png",
    "assets/ui/icons/ui_settings.png",
    "assets/ui/panels/logo_main.png",
    "assets/ui/panels/panel22.png",
    "assets/ui/panels/panel23.png",
    "assets/ui/panels/panel_3.png",
    "assets/ui/panels/panel_boosters.png",
    "assets/ui/panels/panel_coins.png",
    "assets/ui/panels/panel_goals.png",
    "assets/ui/panels/panel_head_boosters.png",
    "assets/ui/panels/panel_king_shop.png",
    "assets/ui/panels/panel_level.png",
    "assets/ui/panels/panel_level_title.png",
    "assets/ui/panels/panel_lives.png",
    "assets/ui/panels/panel_time.png",
    "assets/ui/panels/popup33.png",
    "assets/ui/popups/popup_level_lose.png",
    "assets/ui/popups/popup_level_win.png",
    "assets/ui/popups/popup_king_shop_ru.png",
    "assets/ui/popups/popup_everyday.png",
    "assets/ui/popups/gift_01.png",
    "assets/ui/popups/gift_02.png",
    "assets/ui/popups/gift_03.png",
]

WEB_IMAGE_PATHS = json.loads((ROOT / 'src/optimized-images.js').read_text().split('window.__berriesRuntimeImages=', 1)[1].strip().rstrip(';'))
ASSET_FILES = [WEB_IMAGE_PATHS.get(rel, rel) for rel in ASSET_FILES]
if ROUTE_RUNTIME in INDEX_REFS:
    ASSET_FILES.extend(ROUTE_ASSETS)

AUDIO_COPY = [
    "audio/music/accents/combo.mp3",
    "audio/music/accents/victory.mp3",
    "audio/sfx/berry_pop_soft.mp3",
    "audio/sfx/ice_break.mp3",
    "audio/sfx/special_create_clear_bell.mp3",
    "audio/sfx/special_horizontal_sparkle_whoosh.mp3",
    "audio/sfx/special_vertical_sparkle.mp3",
    "audio/sfx/special_rainbow_magic_spell.mp3",
    "audio/sfx/combo_glitter_chime.mp3",
    "audio/sfx/acorn_superfast_crunch_source.mp3",
    "audio/sfx/vines_break_falling_tree.mp3",
]

# Conservative production dimensions: roughly 1.5-2x the largest in-game display size.
PNG_MAX = {
    "assets/map/map_header_levels.png": (1120, 350),
    "assets/ui/buttons/button_wood.png": (864, 300),
    "assets/ui/buttons/button_royal_family_soon.png": (420, 294),
    "assets/ui/decor/hero_stump_forest.png": (420, 294),
    "assets/ui/panels/logo_main.png": (1024, 700),
    "assets/ui/panels/panel22.png": (512, 970),
    "assets/ui/panels/panel23.png": (900, 223),
    "assets/ui/panels/panel_3.png": (940, 300),
    "assets/ui/panels/panel_boosters.png": (512, 1024),
    "assets/ui/panels/panel_coins.png": (800, 240),
    "assets/ui/panels/panel_goals.png": (512, 1149),
    "assets/ui/panels/panel_head_boosters.png": (760, 220),
    "assets/ui/panels/panel_king_shop.png": (1040, 350),
    "assets/ui/panels/panel_level.png": (940, 320),
    "assets/ui/panels/panel_level_title.png": (1024, 300),
    "assets/ui/panels/panel_lives.png": (840, 280),
    "assets/ui/panels/panel_time.png": (780, 320),
    "assets/ui/panels/popup33.png": (1086, 1448),
    "assets/ui/popups/popup_level_lose.png": (1024, 1280),
    "assets/ui/popups/popup_level_win.png": (1024, 1280),
    "assets/ui/popups/popup_king_shop_ru.png": (900, 1145),
    "assets/ui/popups/popup_everyday.png": (1660, 930),
    "assets/ui/popups/gift_01.png": (384, 384),
    "assets/ui/popups/gift_02.png": (384, 384),
    "assets/ui/popups/gift_03.png": (384, 384),
}

def run(*args):
    subprocess.run(args, check=True)

def copy_one(rel):
    src = ROOT / rel
    if not src.is_file() or src.is_symlink() or not src.resolve().is_relative_to(ROOT):
        raise FileNotFoundError(rel)
    dst = RELEASE / rel
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)

def target_for(rel, size):
    if rel.startswith(("assets/berries/", "assets/blockers/", "assets/boosters/", "assets/specials/")):
        return (256, 256)
    if rel.startswith("assets/characters/king/"):
        return (512, 512)
    if rel.startswith("assets/ui/buttons/level_"):
        return (384, 384)
    if rel.startswith("assets/ui/icons/"):
        return (192, 192)
    return PNG_MAX.get(rel, size)

def resize_to_fit(image, target):
    tw, th = target
    scale = min(1.0, tw / image.width, th / image.height)
    if scale >= 1:
        return image
    size = (max(1, round(image.width * scale)), max(1, round(image.height * scale)))
    return image.resize(size, Image.Resampling.LANCZOS)

def optimize_images():
    for rel in ASSET_FILES:
        path = RELEASE / rel
        if path.suffix.lower() not in {'.png', '.jpg', '.jpeg'}:continue
        try:
            with Image.open(path) as im:
                # Load pixels before saving to the same path; Pillow may otherwise
                # truncate a lazy source image before it has been decoded.
                im.load()
                if path.suffix.lower() in {".jpg", ".jpeg"}:
                    # Full-screen backgrounds remain 1920x1080; only excess pixels/metadata are removed.
                    im = im.convert("RGB").resize((1920, 1080), Image.Resampling.LANCZOS)
                    im.save(path, "JPEG", quality=82, optimize=True, progressive=True)
                else:
                    im = resize_to_fit(im, target_for(rel, im.size))
                    im.save(path, "PNG", optimize=True, compress_level=9)
        except Exception as exc:
            raise RuntimeError(f"Failed to optimize {rel}") from exc

def circular_loop(src, dst, start, length, crossfade=2.0, bitrate="96k"):
    # Circular crossfade: output starts after the head, ends with tail->head crossfade,
    # so the file boundary continues naturally into the beginning.
    end = start + length
    mid_start = crossfade
    mid_end = length - crossfade
    filter_complex = (
        f"[0:a]atrim=start={start}:end={end},asetpts=PTS-STARTPTS,asplit=3[h][m][t];"
        f"[h]atrim=start=0:end={crossfade},asetpts=PTS-STARTPTS[head];"
        f"[m]atrim=start={mid_start}:end={mid_end},asetpts=PTS-STARTPTS[mid];"
        f"[t]atrim=start={mid_end}:end={length},asetpts=PTS-STARTPTS[tail];"
        f"[tail][head]acrossfade=d={crossfade}:c1=tri:c2=tri[cross];"
        f"[mid][cross]concat=n=2:v=0:a=1[out]"
    )
    dst.parent.mkdir(parents=True, exist_ok=True)
    run(
        "ffmpeg", "-y", "-loglevel", "error", "-i", str(src),
        "-filter_complex", filter_complex, "-map", "[out]",
        "-map_metadata", "-1", "-vn", "-c:a", "libmp3lame", "-b:a", bitrate, str(dst)
    )

def optimize_audio():
    # Short production loops; full source tracks remain in the repository for future editing.
    circular_loop(
        ROOT / "audio/music/music_menu_morning.mp3",
        RELEASE / "audio/music/music_menu_morning.mp3",
        start=0, length=42, crossfade=2, bitrate="96k",
    )
    # Final levels 1-20 loop is authored and cut manually. Preserve its exact 23.3 s form:
    # no extra trim and no crossfade. Only strip metadata and encode for production.
    dst = RELEASE / "audio/music/music_gameplay_calm_devonshire_moderato.mp3"
    dst.parent.mkdir(parents=True, exist_ok=True)
    run(
        "ffmpeg", "-y", "-loglevel", "error",
        "-i", str(ROOT / "audio/music/music_gameplay_calm_devonshire_moderato.mp3"),
        "-map_metadata", "-1", "-vn", "-ar", "44100", "-ac", "2",
        "-c:a", "libmp3lame", "-b:a", "128k", "-write_xing", "1", str(dst)
    )
    # This track is already short and 96 kbps; re-encode only to strip metadata/artwork.
    dst = RELEASE / "audio/music/music_gameplay_magic_escape_room.mp3"
    dst.parent.mkdir(parents=True, exist_ok=True)
    run(
        "ffmpeg", "-y", "-loglevel", "error",
        "-i", str(ROOT / "audio/music/music_gameplay_magic_escape_room.mp3"),
        "-map_metadata", "-1", "-vn", "-c:a", "libmp3lame", "-b:a", "96k", str(dst)
    )

    # Vines: keep only the crunchy middle impact so audio ends with the visual break.
    # Source production clip was ~2.59 s; release keeps ~0.88 s (roughly original source 4.50-5.38 s).
    dst = RELEASE / "audio/sfx/vines_break_falling_tree.mp3"
    run(
        "ffmpeg", "-y", "-loglevel", "error",
        "-ss", "0.50", "-i", str(ROOT / "audio/sfx/vines_break_falling_tree.mp3"),
        "-t", "0.88",
        "-af", "afade=t=in:st=0:d=0.015,afade=t=out:st=0.80:d=0.08",
        "-map_metadata", "-1", "-vn", "-ar", "44100", "-ac", "2",
        "-c:a", "libmp3lame", "-b:a", "128k", str(dst)
    )

def replace_exact(path, old, new, count=1):
    text = path.read_text(encoding="utf-8")
    if text.count(old) != count:
        raise RuntimeError(f"production gate changed in {path.name}: expected {count} occurrences of {old!r}")
    path.write_text(text.replace(old, new), encoding="utf-8")

def prepare_runtime_text():
    # Keep CC BY attribution as displayed in the existing game. The reviewed
    # source recordings are copied/optimized exactly as before; no new audio.
    # Hard-disable preview flags in production JS rather than just hiding a link.
    replace_exact(RELEASE / "src/campaign.js",
                  "PREVIEW=typeof window!=='undefined'&&window.BERRIES_PREVIEW===true",
                  "PREVIEW=false")
    replace_exact(RELEASE / "src/platform/platform.js",
                  "mock=window.BERRIES_PREVIEW===true&&window.BERRIES_REWARDED_MOCK===true&&requestedPlatform==='local'",
                  "mock=false")
    local = RELEASE / "src/platform/local.js"
    lt = local.read_text(encoding="utf-8")
    marker = "// Explicit closed-preview fixture only."
    if lt.count(marker) != 1 or not lt.endswith("})();\n"):
        raise RuntimeError("local mock adapter boundary changed")
    # Remove the mock confirm/registration code completely.
    local.write_text(lt.split(marker, 1)[0] + "})();\n", encoding="utf-8")
    runtime = RELEASE / "src/runtime_stable_v10.js"
    match = "new URLSearchParams(window.location.search).get('mapEditor')==='1'"
    replace_exact(runtime, match, "false", 2 if ROUTE_RUNTIME in INDEX_REFS else 1)
    replace_exact(runtime, "p.toggleDebugGrid=function(force){",
                  "p.toggleDebugGrid=function(force){return;")
    if ROUTE_RUNTIME in INDEX_REFS:
        replace_exact(RELEASE / ROUTE_RUNTIME,
                      "const previewRequested=search=>new URLSearchParams(search).get('mapPreview')==='1';",
                      "const previewRequested=search=>false;")
    if re.search(r"BERRIES_(?:PREVIEW|REWARDED_MOCK)\s*=", ENTRY):
        raise RuntimeError("refusing a preview-configured index for public build")

MUSIC_OUTPUTS = [
    "audio/music/music_menu_morning.mp3",
    "audio/music/music_gameplay_calm_devonshire_moderato.mp3",
    "audio/music/music_gameplay_magic_escape_room.mp3",
]

def verify_release(root, rel_names):
    expected = set(RUNTIME_FILES + ASSET_FILES + AUDIO_COPY + MUSIC_OUTPUTS)
    assert set(rel_names) == expected, f"allowlist difference: {set(rel_names) ^ expected}"
    assert len(rel_names) == len(set(rel_names)), "duplicate paths"
    assert set(entry_links((root / "index.html").read_text(encoding="utf-8"))) <= expected
    # Runtime URL references resolve via original->optimized map. The route
    # module composes literal relative assets, validated in actual preload below.
    for rel in RUNTIME_FILES:
        if not rel.startswith("src/") or not rel.endswith(".js") or rel in ("src/optimized-images.js", ROUTE_RUNTIME):
            continue
        source = (root / rel).read_text(encoding="utf-8")
        refs = set(re.findall(r"(?:assets|audio)/[A-Za-z0-9_./-]+\.(?:png|webp|jpg|mp3|json)", source))
        missing = {x for x in refs if WEB_IMAGE_PATHS.get(x, x) not in expected}
        assert not missing, f"{rel}: missing runtime references {missing}"
    if ROUTE_RUNTIME in INDEX_REFS:
        for kind in ("wooden", "royal", "gold"):
            base = root / ROUTE_PREFIX / f"chest-{kind}"
            data = json.loads(base.with_suffix(".json").read_text(encoding="utf-8"))
            with Image.open(base.parent / f"{base.name}-atlas.webp") as atlas:
                frames = data["frames"]
                values = frames.values() if isinstance(frames, dict) else frames
                for item in values:
                    f = item.get("frame", item)
                    assert f["x"] >= 0 and f["y"] >= 0 and f["w"] > 0 and f["h"] > 0
                    assert f["x"] + f["w"] <= atlas.width and f["y"] + f["h"] <= atlas.height, f"out of atlas: {kind}"
                assert len(frames) == 8, f"unexpected animation count: {kind}"
                if "cellSize" in data:
                    assert data["atlasSize"] == [atlas.width, atlas.height]
                    assert data["cellSize"] == [640, 640]
                    assert [f["index"] for f in frames] == list(range(8))
                    assert sum(f["durationMs"] for f in frames) == data["totalDurationMs"]
                    assert data["image"] == f"{base.name}-atlas.webp"
    test = r"""
const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs'),path=require('node:path');
const root=process.argv[1]; const code=p=>fs.readFileSync(path.join(root,p),'utf8');
const read=p=>fs.existsSync(path.join(root,p));
const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
const window={BERRIES_PREVIEW:true,BERRIES_REWARDED_MOCK:true,localStorage:storage,navigator:{language:'ru'},addEventListener(){}};
const context={window,localStorage:storage,Date,Map,Promise,console,document:{documentElement:{},addEventListener(){}}};
for(const rel of ['src/platform/platform.js','src/platform/local.js','src/campaign.js'])vm.runInNewContext(code(rel),context);
(async()=>{
 const p=window.BerriesPlatform,c=window.BerriesCampaign;
 await p.init();assert.equal(p.id,'local');assert.equal(p.capabilities.rewarded,false);assert.equal(p.capabilities.rewardedLife,undefined);
 assert.equal(await p.showRewardedVideo('map_life'),false);assert.equal(c.KEY,'berries_campaign_v1');c.read();
 assert(!code('src/platform/local.js').includes('local-rewarded-mock'));
 assert(!code('src/runtime_stable_v10.js').includes(".get('mapEditor')"));
 if(read('src/route-map.js')){
  const m=require(path.join(root,'src/route-map.js'));assert.equal(m.previewRequested('?mapPreview=1'),false);
  for(const id of Object.keys(m.SHEETS)){
    const map=m.configuredPage(id,c),wanted=[];
    const fake={textures:{exists:()=>false},cache:{json:{exists:()=>false}},load:{image:(k,u)=>wanted.push(u),atlas:(k,u,j)=>wanted.push(u,j),spritesheet:(k,u)=>wanted.push(u),json:(k,u)=>wanted.push(u)}};
    m.preload(fake,{map,preview:false},c);
    assert(wanted.length>0);for(const uri of wanted)assert(read(uri.split('?')[0]),'missing '+uri);
  }
  for(const id of ['wooden','royal','gold']){
    const base=path.join(root,'assets/web/map/route-v1','chest-'+id);
    const atlas=JSON.parse(fs.readFileSync(base+'.json','utf8'));assert(Object.keys(atlas.frames).length>0);
  }
 }
 console.log('PASS production flags ignored; local mock absent; actual route preload paths exist');
})().catch(e=>{console.error(e);process.exitCode=1});
"""
    for rel in RUNTIME_FILES:
        if rel.endswith(".js") and rel != "vendor/phaser.min.js":
            run("node", "--check", str(root / rel))
    run("node", "-e", test, str(root))

def build():
    if RELEASE.exists() or OUTPUT.exists() or MANIFEST.exists():
        raise FileExistsError("Choose new release dir/archive; preserve previous build files (including manifest)")
    RELEASE.mkdir(parents=True)

    for rel in RUNTIME_FILES + ASSET_FILES + AUDIO_COPY:
        copy_one(rel)

    optimize_images()
    optimize_audio()
    prepare_runtime_text()

    release_files = sorted(p for p in RELEASE.rglob("*") if p.is_file())
    rel_names = [p.relative_to(RELEASE).as_posix() for p in release_files]

    verify_release(RELEASE, rel_names)
    assert "index.html" in rel_names
    assert not any(name.startswith("archive_unused/") for name in rel_names)
    assert not any(name.endswith(".gitkeep") for name in rel_names)
    assert not any(re.search(r"[А-Яа-яЁё ]", name) for name in rel_names)
    assert "audio/music/music_event_adventureland.mp3" not in rel_names
    assert "audio/sfx/berry_pop.mp3" not in rel_names
    assert not any("queen/" in name for name in rel_names)

    unpacked = sum(p.stat().st_size for p in release_files)
    with zipfile.ZipFile(OUTPUT, "x", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path in release_files:
            archive.write(path, path.relative_to(RELEASE).as_posix())

    with zipfile.ZipFile(OUTPUT) as archive:
        assert archive.testzip() is None
        assert archive.namelist().count("index.html") == 1
        assert set(archive.namelist()) == set(rel_names)

    zip_bytes = OUTPUT.stat().st_size
    # Guardrail: if future work accidentally re-adds source-sized media, fail the release.
    assert zip_bytes < 20_000_000, f"release unexpectedly large: {zip_bytes}"

    result = {
        "file": str(OUTPUT),
        "files": len(release_files),
        "unpacked_bytes": unpacked,
        "zip_bytes": zip_bytes,
        "sha256": hashlib.sha256(OUTPUT.read_bytes()).hexdigest(),
        "policy": "explicit allowlist + production gates + existing image/audio optimization",
        "route_map": ROUTE_RUNTIME in INDEX_REFS,
        "platform": "local (SDK-free, no mock)",
        "excluded_source_root": "archive_unused/",
    }
    MANIFEST.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(result, indent=2, ensure_ascii=False))

if __name__ == "__main__":
    build()
