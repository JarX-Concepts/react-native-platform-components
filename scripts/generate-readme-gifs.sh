#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
ASSETS_DIR="$PROJECT_DIR/assets"
ARTIFACTS_DIR="$PROJECT_DIR/example/artifacts"

# Output size: 460px wide is crisp at the height the docs show the GIFs (480px)
# on a retina display; override for a quick low-resolution pass
GIF_WIDTH="${GIF_WIDTH:-460}"
GIF_FPS="${GIF_FPS:-20}"

# The Android flows sit still wherever Detox waits for the emulator to go
# idle, for longer the busier the machine is, which makes their recordings
# two to five times longer than the iOS ones. In the Android GIFs every pause
# (a stretch of identical frames) is cut to at most ANDROID_PAUSE_CAP
# seconds, while everything that moves plays at its own speed (0 turns it
# off). 0.6 s still shows each open menu long enough to read.
ANDROID_PAUSE_CAP="${ANDROID_PAUSE_CAP:-0.6}"
# A slow emulator also reaches the demo later: the seconds between which to
# look for the switch to it (see navigation_trim). On a fast emulator, which
# shows the demo about 7 s in, use ANDROID_NAV_FROM=1.5 ANDROID_NAV_WINDOW=8:
# a later window catches the flow's own menus instead. Demos low in the demo
# menu (which scrolls first) arrive a few seconds later; pass those trims by
# hand (TRIM_<GIF NAME>, see convert_to_gif)
ANDROID_NAV_FROM="${ANDROID_NAV_FROM:-8}"
ANDROID_NAV_WINDOW="${ANDROID_NAV_WINDOW:-30}"

# Length and size budget. Each GIF keeps at most this many seconds of its own
# timeline (after the trim and, on Android, the pause cap); 0 turns the cap
# off. A flow that scrolls changes nearly every pixel of every frame, so the
# GIF costs 3-5 MB per 10 s on Android (2026-11: Button 11 MB for 33 s, a
# re-recorded SegmentedControl 17 MB for 47 s) against about 1 MB per 10 s
# for most iOS flows. MAX_<GIF NAME>=<s> overrides the cap for one GIF, e.g.
# MAX_ANDROID_TEXTFIELD=60.
IOS_GIF_MAX_SECONDS="${IOS_GIF_MAX_SECONDS:-45}"
ANDROID_GIF_MAX_SECONDS="${ANDROID_GIF_MAX_SECONDS:-30}"
# A GIF over GIF_MAX_MB (whole MiB) is encoded again at 60% of the frame rate
# (20, 12, then GIF_MIN_FPS), which keeps the whole flow but makes scrolling
# choppier. Smaller steps barely help: the emulator records at about 15 fps,
# so at 20 the GIF only repeats frames, which cost almost nothing. A GIF
# still over budget at GIF_MIN_FPS is listed at the end; GIF_STRICT=1 then
# exits with an error. The docs show these GIFs one per page; the README's
# showreel has its own limit (under ~8 MB, see scripts/visuals/showreel.mjs).
# In 2026-11 most GIFs were 0.2-4.7 MiB; the six above 5 were the longest
# flows (iOS TabBar 8.5 at 56 s; iOS ContextMenu, Button, LiquidGlass and
# TextField 6-7 at 48-62 s; Android Button 11 at 33 s).
GIF_MAX_MB="${GIF_MAX_MB:-5}"
# The iOS Popover flow ends on the app's close and unmount timers, which
# look the same as its first steps; the GIF stops after the popover mode
MAX_IOS_POPOVER="${MAX_IOS_POPOVER:-26}"
GIF_MIN_FPS="${GIF_MIN_FPS:-10}"

# GIFS=ios-switch,android-switch converts only the GIFs named (and skips the
# hero and showreel, which `yarn generate:visuals` builds). Only those GIFs'
# recordings need to exist then.

echo "=== README GIF Generator ==="
echo ""

# Steps 1-2: Run e2e tests. Set SKIP_E2E=1 to convert the latest recorded
# artifacts instead (e.g. after running Jest directly with DETOX_CONFIGURATION).
if [ -z "$SKIP_E2E" ]; then
    # A fixed clock, full battery and signal in the recordings' status bars
    export E2E_CLEAN_STATUS_BAR=1
    # Also capture the Showcase screen for the social card
    # (e2e/showcase.test.ts, skipped otherwise)
    export E2E_SHOWCASE=1

    echo "Step 1: Running iOS e2e tests..."
    yarn test:e2e:ios

    echo ""
    echo "Step 2: Running Android e2e tests..."
    yarn test:e2e:android
else
    echo "Steps 1-2: Skipped (SKIP_E2E is set)"
fi

echo ""
echo "Step 3: Finding the newest recording of each flow..."

# The newest passing recording of a flow across every artifacts run, so a
# single-flow run (see CONTRIBUTING) refreshes just that component's GIFs.
# The Android prefix matches both android.emu.release and android.att.release
# runs (an emulator pinned with DETOX_DEVICE_NAME=emulator-<port>).
newest_flow() {
    local config_prefix="$1" flow="$2"
    find "$ARTIFACTS_DIR" -type f -path "*/${config_prefix}.*/✓ Platform Components Example should test ${flow}/test.mp4" -print0 2>/dev/null \
        | xargs -0 ls -t 2>/dev/null | head -1
}

# The same for a flow titled "should test <name> functionality"
newest_recording() {
    newest_flow "$1" "$2 functionality"
}

# Locate the 43 video files (LiquidGlass is iOS-only)
ANDROID_RUNS='android.*.release'
IOS_TEXTFIELD=$(newest_recording ios.sim.release "Text Field")
IOS_SEARCHFIELD=$(newest_recording ios.sim.release "Search Field")
IOS_DATEPICKER=$(newest_recording ios.sim.release "Date Picker")
IOS_SELECTIONMENU=$(newest_recording ios.sim.release "Selection Menu")
IOS_CONTEXTMENU=$(newest_recording ios.sim.release "Context Menu")
IOS_ACTIONSHEET=$(newest_recording ios.sim.release "Action Sheet")
IOS_POPOVER=$(newest_recording ios.sim.release "Popover")
IOS_DIALOG=$(newest_recording ios.sim.release "Dialog")
IOS_CHIP=$(newest_flow ios.sim.release "Chip group selection")
IOS_SWITCH=$(newest_recording ios.sim.release "Switch")
IOS_CHECKBOX=$(newest_recording ios.sim.release "Checkbox")
IOS_RADIOGROUP=$(newest_flow ios.sim.release "Radio Group selection")
IOS_SEGMENTEDCONTROL=$(newest_recording ios.sim.release "Segmented Control")
IOS_TABBAR=$(newest_recording ios.sim.release "Tab Bar")
IOS_NAVIGATIONRAIL=$(newest_recording ios.sim.release "Navigation Rail")
IOS_BUTTON=$(newest_recording ios.sim.release "Button")
IOS_FAB=$(newest_recording ios.sim.release "Floating Action Button")
IOS_FLOATINGTOOLBAR=$(newest_recording ios.sim.release "Floating Toolbar")
IOS_GLASSDISCLOSURE=$(newest_recording ios.sim.release "Glass Disclosure")
IOS_PROGRESSINDICATOR=$(newest_recording ios.sim.release "Progress Indicator")
IOS_LIQUIDGLASS=$(newest_recording ios.sim.release "Liquid Glass")
IOS_THEME=$(newest_recording ios.sim.release "Theme")
ANDROID_TEXTFIELD=$(newest_recording "$ANDROID_RUNS" "Text Field")
ANDROID_SEARCHFIELD=$(newest_recording "$ANDROID_RUNS" "Search Field")
ANDROID_DATEPICKER=$(newest_recording "$ANDROID_RUNS" "Date Picker")
ANDROID_SELECTIONMENU=$(newest_recording "$ANDROID_RUNS" "Selection Menu")
ANDROID_CONTEXTMENU=$(newest_recording "$ANDROID_RUNS" "Context Menu")
ANDROID_ACTIONSHEET=$(newest_recording "$ANDROID_RUNS" "Action Sheet")
ANDROID_POPOVER=$(newest_recording "$ANDROID_RUNS" "Popover")
ANDROID_DIALOG=$(newest_recording "$ANDROID_RUNS" "Dialog")
ANDROID_CHIP=$(newest_flow "$ANDROID_RUNS" "Chip group selection")
ANDROID_SWITCH=$(newest_recording "$ANDROID_RUNS" "Switch")
ANDROID_CHECKBOX=$(newest_recording "$ANDROID_RUNS" "Checkbox")
ANDROID_RADIOGROUP=$(newest_flow "$ANDROID_RUNS" "Radio Group selection")
ANDROID_SEGMENTEDCONTROL=$(newest_recording "$ANDROID_RUNS" "Segmented Control")
ANDROID_TABBAR=$(newest_recording "$ANDROID_RUNS" "Tab Bar")
ANDROID_NAVIGATIONRAIL=$(newest_recording "$ANDROID_RUNS" "Navigation Rail")
ANDROID_BUTTON=$(newest_recording "$ANDROID_RUNS" "Button")
ANDROID_FAB=$(newest_recording "$ANDROID_RUNS" "Floating Action Button")
ANDROID_FLOATINGTOOLBAR=$(newest_recording "$ANDROID_RUNS" "Floating Toolbar")
ANDROID_GLASSDISCLOSURE=$(newest_recording "$ANDROID_RUNS" "Glass Disclosure")
ANDROID_PROGRESSINDICATOR=$(newest_recording "$ANDROID_RUNS" "Progress Indicator")
ANDROID_THEME=$(newest_recording "$ANDROID_RUNS" "Theme")

# Verify all files exist (LiquidGlass is iOS-only, no Android video). With
# GIFS set, convert_to_gif checks just the recordings it converts.
[ -n "$GIFS" ] || for f in "$IOS_TEXTFIELD" "$IOS_SEARCHFIELD" "$IOS_DATEPICKER" "$IOS_SELECTIONMENU" "$IOS_CONTEXTMENU" "$IOS_ACTIONSHEET" "$IOS_POPOVER" "$IOS_DIALOG" "$IOS_CHIP" "$IOS_SWITCH" "$IOS_CHECKBOX" "$IOS_RADIOGROUP" "$IOS_SEGMENTEDCONTROL" "$IOS_TABBAR" "$IOS_NAVIGATIONRAIL" "$IOS_BUTTON" "$IOS_FAB" "$IOS_FLOATINGTOOLBAR" "$IOS_GLASSDISCLOSURE" "$IOS_PROGRESSINDICATOR" "$IOS_LIQUIDGLASS" "$IOS_THEME" "$ANDROID_TEXTFIELD" "$ANDROID_SEARCHFIELD" "$ANDROID_DATEPICKER" "$ANDROID_SELECTIONMENU" "$ANDROID_CONTEXTMENU" "$ANDROID_ACTIONSHEET" "$ANDROID_POPOVER" "$ANDROID_DIALOG" "$ANDROID_CHIP" "$ANDROID_SWITCH" "$ANDROID_CHECKBOX" "$ANDROID_RADIOGROUP" "$ANDROID_SEGMENTEDCONTROL" "$ANDROID_TABBAR" "$ANDROID_NAVIGATIONRAIL" "$ANDROID_BUTTON" "$ANDROID_FAB" "$ANDROID_FLOATINGTOOLBAR" "$ANDROID_GLASSDISCLOSURE" "$ANDROID_PROGRESSINDICATOR" "$ANDROID_THEME"; do
    if [ -z "$f" ] || [ ! -f "$f" ]; then
        echo "Error: No recording found for one of the flows (run its Detox test first)"
        exit 1
    fi
done

[ -n "$GIFS" ] || echo "All 43 videos found!"

# GIFs still over GIF_MAX_MB at GIF_MIN_FPS (see convert_to_gif)
OVER_BUDGET=()

# Create temp directory for processing
TEMP_DIR=$(mktemp -d)
trap "rm -rf $TEMP_DIR" EXIT

echo ""
echo "Step 4: Processing videos..."

# Function to convert video to optimized paletted GIF
convert_to_gif() {
    local input="$1"
    local output="$2"
    local trim_start="$3"
    local fps="${4:-$GIF_FPS}"
    local pause_cap="${5:-0}"

    # GIFS=ios-switch,android-switch converts just those
    local name
    name="$(basename "$output" .gif)"
    if [ -n "$GIFS" ] && [[ ",$GIFS," != *",$name,"* ]]; then
        return
    fi
    if [ -z "$input" ] || [ ! -f "$input" ]; then
        echo "Error: No recording found for $name.gif (run its Detox test first)"
        exit 1
    fi
    local var_name
    var_name="$(echo "$name" | tr 'a-z-' 'A-Z_')"

    # A trim set by hand wins over the detected one: TRIM_<GIF NAME>, e.g.
    # TRIM_ANDROID_CHECKBOX=7.3 for android-checkbox.gif. The detection looks
    # for the largest change on screen, and a demo that looks much like the
    # Date Picker one (white cards on the same background) can score below
    # the flow's own first steps
    local override="TRIM_$var_name"
    if [ -n "${!override}" ]; then
        trim_start="${!override}"
    fi

    # The length cap: MAX_<GIF NAME>, else the platform's (see
    # IOS_GIF_MAX_SECONDS). It cuts the GIF's own timeline, after the pauses
    # are shortened, so it keeps as much of the flow as it can, and after the
    # frame rate is fixed: on the recordings' variable frame rate the last
    # frame kept would otherwise hold until the next one, seconds later
    local max_override="MAX_$var_name"
    local max_seconds="$IOS_GIF_MAX_SECONDS"
    [[ "$name" == android-* ]] && max_seconds="$ANDROID_GIF_MAX_SECONDS"
    [ -n "${!max_override}" ] && max_seconds="${!max_override}"
    local cap=""
    if [ "$max_seconds" != "0" ]; then
        cap="trim=duration=$max_seconds,"
    fi

    local trimmed_input="$input"

    # Drop the frames that repeat the one before, then close each gap that
    # leaves to at most pause_cap seconds (see ANDROID_PAUSE_CAP); fps fills
    # the shortened pauses back in
    local pauses=""
    if [ "$pause_cap" != "0" ]; then
        pauses="mpdecimate,setpts='if(eq(N,0),0,PREV_OUTPTS+min(PTS-PREV_INPTS,$pause_cap/TB))',"
    fi

    # If we need to trim, create a trimmed version first. It is re-encoded
    # losslessly rather than stream-copied: the emulator's recordings can have
    # a single keyframe, at the start, and a copy cut after it starts on
    # frames that only hold what changed
    if [ -n "$trim_start" ]; then
        trimmed_input="$TEMP_DIR/trimmed_$(basename "$output" .gif).mp4"
        echo "  Trimming first ${trim_start}s from $(basename "$input")..."
        ffmpeg -y -ss "$trim_start" -i "$input" -c:v libx264 -qp 0 -preset ultrafast "$trimmed_input" 2>/dev/null
    fi

    # The palette (128 colors, which UI needs no more than) is built from the
    # differences between frames and applied with an ordered dither: it keeps
    # text edges clean, and unlike error diffusion it leaves unchanged pixels
    # unchanged from frame to frame, so the long flows that scroll stay a
    # reasonable size. Over budget, it is encoded again at a lower frame rate
    # (see GIF_MAX_MB).
    local budget=$((GIF_MAX_MB * 1024 * 1024))
    local size
    while true; do
        echo "  Generating palette for $name.gif ($fps fps)..."
        ffmpeg -y -i "$trimmed_input" -vf "${pauses}fps=$fps,${cap}scale=$GIF_WIDTH:-1:flags=lanczos,palettegen=max_colors=128:stats_mode=diff" "$TEMP_DIR/palette.png" 2>/dev/null

        echo "  Creating GIF: $name.gif..."
        ffmpeg -y -i "$trimmed_input" -i "$TEMP_DIR/palette.png" \
            -filter_complex "${pauses}fps=$fps,${cap}scale=$GIF_WIDTH:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" \
            "$output" 2>/dev/null

        size=$(wc -c < "$output" | tr -d ' ')
        if [ "$size" -le "$budget" ] || [ "$fps" -le "$GIF_MIN_FPS" ]; then
            break
        fi
        local lower=$((fps * 3 / 5))
        [ "$lower" -lt "$GIF_MIN_FPS" ] && lower="$GIF_MIN_FPS"
        echo "  $name.gif is $(mib "$size") MiB, over the ${GIF_MAX_MB} MiB budget; trying $lower fps"
        fps="$lower"
    done

    local seconds
    seconds=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$output")
    echo "  Done: $output ($(mib "$size") MiB, ${seconds%.*} s, $fps fps)"
    if [ "$size" -gt "$budget" ]; then
        echo "  Warning: $name.gif is over the ${GIF_MAX_MB} MiB budget; shorten it with MAX_$var_name=<s>"
        OVER_BUDGET+=("$name.gif ($(mib "$size") MiB)")
    fi
}

# Bytes as MiB with one decimal
mib() {
    awk -v b="$1" 'BEGIN { printf "%.1f", b / 1048576 }'
}

# Seconds to trim from a test that navigates from the Date Picker demo: up to
# the switch to the demo, plus a short margin. That is the largest scene
# change between 1.5 and 12 seconds in, or a nearly as large one in the three
# seconds after it: opening the demo menu is usually the smaller change, but
# not always. The second and third arguments move the window, for Android:
# the switch time varies between runs there, and the app's reload at the
# start of each flow can take a few seconds.
navigation_trim() {
    local trim
    trim=$(ffmpeg -t "${2:-12}" -i "$1" -vf "select='gt(scene,0.01)*gte(t,${3:-1.5})',metadata=print:key=lavfi.scene_score" -f null - 2>&1 \
        | grep -oE "pts_time:[0-9.]+|lavfi.scene_score=[0-9.]+" | paste - - \
        | awk -F'[:=\t]' '
            { t[NR] = $2 + 0; s[NR] = $4 + 0; if (s[NR] > best) { best = s[NR]; at = t[NR] } }
            END {
                if (at == "") exit
                pick = at
                for (i = 1; i <= NR; i++) if (t[i] > at && t[i] <= at + 3 && s[i] >= 0.7 * best) pick = t[i]
                printf "%.2f", pick + 0.4
            }')
    echo "${trim:-3}"
}

# Seconds to trim from a flow whose first step opens a dialog over a dimmed
# page (the Android action sheet and dialog): the GIF starts a little before
# the scrim first darkens the page, by then on the demo. There the scrim, not
# the switch to the demo, is the largest scene change, and the switch between
# the two light pages scores below the demo menu, so navigation_trim would
# start the GIF on the menu or past the first sheet. The third argument is
# the scene score that counts as the scrim: the alert dialog's scrim fades in
# over several frames, none of which scores 0.3 on a fast emulator, so the
# dialog flow passes a lower one (still twice the switch to the demo's score).
dialog_trim() {
    local trim
    trim=$(ffmpeg -i "$1" -vf "select='gt(scene,${3:-0.3})*gte(t,1.5)',metadata=print:key=lavfi.scene_score" -f null - 2>&1 \
        | grep -oE "pts_time:[0-9.]+" | head -1 \
        | awk -F: -v lead="${2:-1.2}" '{ t = $2 - lead; if (t < 0) t = 0; printf "%.2f", t }')
    echo "${trim:-3}"
}

# Convert all 43 videos to GIFs (LiquidGlass is iOS-only)
convert_to_gif "$IOS_TEXTFIELD" "$ASSETS_DIR/ios-textfield.gif" "$(navigation_trim "$IOS_TEXTFIELD")"
convert_to_gif "$ANDROID_TEXTFIELD" "$ASSETS_DIR/android-textfield.gif" "$(navigation_trim "$ANDROID_TEXTFIELD" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$IOS_SEARCHFIELD" "$ASSETS_DIR/ios-searchfield.gif" "$(navigation_trim "$IOS_SEARCHFIELD")"
# The Android Search Field and Popover flows: navigation_trim lands on a step
# after the switch to the demo (2026-12: the demo showed 7.0 s in; pass
# TRIM_ANDROID_SEARCHFIELD=7.4 TRIM_ANDROID_POPOVER=7.4)
convert_to_gif "$ANDROID_SEARCHFIELD" "$ASSETS_DIR/android-searchfield.gif" "$(navigation_trim "$ANDROID_SEARCHFIELD" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$IOS_DATEPICKER" "$ASSETS_DIR/ios-datepicker.gif" ""
convert_to_gif "$IOS_SELECTIONMENU" "$ASSETS_DIR/ios-selectionmenu.gif" "$(navigation_trim "$IOS_SELECTIONMENU")"
convert_to_gif "$IOS_CONTEXTMENU" "$ASSETS_DIR/ios-contextmenu.gif" "$(navigation_trim "$IOS_CONTEXTMENU")"
convert_to_gif "$IOS_ACTIONSHEET" "$ASSETS_DIR/ios-actionsheet.gif" "$(navigation_trim "$IOS_ACTIONSHEET")"
convert_to_gif "$IOS_POPOVER" "$ASSETS_DIR/ios-popover.gif" "$(navigation_trim "$IOS_POPOVER")"
convert_to_gif "$IOS_DIALOG" "$ASSETS_DIR/ios-dialog.gif" "$(navigation_trim "$IOS_DIALOG")"
convert_to_gif "$IOS_CHIP" "$ASSETS_DIR/ios-chip.gif" "$(navigation_trim "$IOS_CHIP")"
convert_to_gif "$IOS_SWITCH" "$ASSETS_DIR/ios-switch.gif" "$(navigation_trim "$IOS_SWITCH")"
convert_to_gif "$IOS_CHECKBOX" "$ASSETS_DIR/ios-checkbox.gif" "$(navigation_trim "$IOS_CHECKBOX")"
convert_to_gif "$IOS_RADIOGROUP" "$ASSETS_DIR/ios-radiogroup.gif" "$(navigation_trim "$IOS_RADIOGROUP")"
convert_to_gif "$IOS_SEGMENTEDCONTROL" "$ASSETS_DIR/ios-segmentedcontrol.gif" "$(navigation_trim "$IOS_SEGMENTEDCONTROL")"
convert_to_gif "$IOS_TABBAR" "$ASSETS_DIR/ios-tabbar.gif" "$(navigation_trim "$IOS_TABBAR")"
convert_to_gif "$IOS_NAVIGATIONRAIL" "$ASSETS_DIR/ios-navigationrail.gif" "$(navigation_trim "$IOS_NAVIGATIONRAIL")"
convert_to_gif "$IOS_BUTTON" "$ASSETS_DIR/ios-button.gif" "$(navigation_trim "$IOS_BUTTON")"
convert_to_gif "$IOS_FAB" "$ASSETS_DIR/ios-floatingactionbutton.gif" "$(navigation_trim "$IOS_FAB")"
convert_to_gif "$IOS_FLOATINGTOOLBAR" "$ASSETS_DIR/ios-floatingtoolbar.gif" "$(navigation_trim "$IOS_FLOATINGTOOLBAR")"
convert_to_gif "$IOS_GLASSDISCLOSURE" "$ASSETS_DIR/ios-glassdisclosure.gif" "$(navigation_trim "$IOS_GLASSDISCLOSURE")"
convert_to_gif "$IOS_PROGRESSINDICATOR" "$ASSETS_DIR/ios-progressindicator.gif" "$(navigation_trim "$IOS_PROGRESSINDICATOR")"
convert_to_gif "$IOS_LIQUIDGLASS" "$ASSETS_DIR/ios-liquidglass.gif" "$(navigation_trim "$IOS_LIQUIDGLASS")" 15
convert_to_gif "$IOS_THEME" "$ASSETS_DIR/ios-theme.gif" "$(navigation_trim "$IOS_THEME")"
# The Android flows start on the app reloading, a few seconds on a slow emulator
convert_to_gif "$ANDROID_DATEPICKER" "$ASSETS_DIR/android-datepicker.gif" "$(navigation_trim "$ANDROID_DATEPICKER" 8)" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_SELECTIONMENU" "$ASSETS_DIR/android-selectionmenu.gif" "$(navigation_trim "$ANDROID_SELECTIONMENU" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_CONTEXTMENU" "$ASSETS_DIR/android-contextmenu.gif" "$(navigation_trim "$ANDROID_CONTEXTMENU" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_ACTIONSHEET" "$ASSETS_DIR/android-actionsheet.gif" "$(dialog_trim "$ANDROID_ACTIONSHEET")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_POPOVER" "$ASSETS_DIR/android-popover.gif" "$(navigation_trim "$ANDROID_POPOVER" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_DIALOG" "$ASSETS_DIR/android-dialog.gif" "$(dialog_trim "$ANDROID_DIALOG" 1.3 0.15)" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_CHIP" "$ASSETS_DIR/android-chip.gif" "$(navigation_trim "$ANDROID_CHIP" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_SWITCH" "$ASSETS_DIR/android-switch.gif" "$(navigation_trim "$ANDROID_SWITCH" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_CHECKBOX" "$ASSETS_DIR/android-checkbox.gif" "$(navigation_trim "$ANDROID_CHECKBOX" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_RADIOGROUP" "$ASSETS_DIR/android-radiogroup.gif" "$(navigation_trim "$ANDROID_RADIOGROUP" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_SEGMENTEDCONTROL" "$ASSETS_DIR/android-segmentedcontrol.gif" "$(navigation_trim "$ANDROID_SEGMENTEDCONTROL" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_TABBAR" "$ASSETS_DIR/android-tabbar.gif" "$(navigation_trim "$ANDROID_TABBAR" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_NAVIGATIONRAIL" "$ASSETS_DIR/android-navigationrail.gif" "$(navigation_trim "$ANDROID_NAVIGATIONRAIL" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_BUTTON" "$ASSETS_DIR/android-button.gif" "$(navigation_trim "$ANDROID_BUTTON" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_FAB" "$ASSETS_DIR/android-floatingactionbutton.gif" "$(navigation_trim "$ANDROID_FAB" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_FLOATINGTOOLBAR" "$ASSETS_DIR/android-floatingtoolbar.gif" "$(navigation_trim "$ANDROID_FLOATINGTOOLBAR" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_GLASSDISCLOSURE" "$ASSETS_DIR/android-glassdisclosure.gif" "$(navigation_trim "$ANDROID_GLASSDISCLOSURE" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_PROGRESSINDICATOR" "$ASSETS_DIR/android-progressindicator.gif" "$(navigation_trim "$ANDROID_PROGRESSINDICATOR" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"
convert_to_gif "$ANDROID_THEME" "$ASSETS_DIR/android-theme.gif" "$(navigation_trim "$ANDROID_THEME" "$ANDROID_NAV_WINDOW" "$ANDROID_NAV_FROM")" "" "$ANDROID_PAUSE_CAP"

if [ ${#OVER_BUDGET[@]} -gt 0 ]; then
    echo ""
    echo "Over the ${GIF_MAX_MB} MiB budget at ${GIF_MIN_FPS} fps:"
    printf '  %s\n' "${OVER_BUDGET[@]}"
    if [ -n "$GIF_STRICT" ]; then
        exit 1
    fi
fi

echo ""
if [ -n "$GIFS" ]; then
    echo "Step 5: Skipped (GIFS is set; yarn generate:visuals builds them)"
else
    echo "Step 5: README hero, social card and showreel..."
    node "$SCRIPT_DIR/visuals/stills.mjs"
    node "$SCRIPT_DIR/visuals/showreel.mjs"
fi

echo ""
echo "=== Complete! ==="
echo ""
echo "Generated GIFs in $ASSETS_DIR:"
ls -lh "$ASSETS_DIR"/*.gif
