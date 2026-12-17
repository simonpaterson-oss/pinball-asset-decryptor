"""Simon (2026-12-17: "create this lot from scratch and replace the Stern system"): stage 1 of the start menu takeover -
modeselect.cfg `takeover` leaves PAD's slot the start menu's only entry (the game's own STANDARD, COMPETITION and
CHALLENGE all off it), PAD's top level is a level like any folder (Step, Step with BACK or the List), BACK at the top
runs the menu's countdown out (the game closes it), and an entry can play the game's COMPETITION (kind 16, `compflag`)."""
import os
import shutil
import subprocess

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SDK = os.path.join(ROOT, "tools", "spike2_emu", "modes", "sdk")
RUNTIME = os.path.join(SDK, "pad_mode_runtime.c")
LE_PORT = os.path.join(SDK, "ports", "godzilla_le-1.16.port")
CC = shutil.which("gcc") or shutil.which("cc")
needs_cc = pytest.mark.skipif(not CC or os.name == "nt", reason="needs a C compiler (WSL or Linux)")


def _rt():
    with open(RUNTIME, encoding="utf-8") as f:
        return f.read()


def _lift(src, signature):
    i = src.index(signature)
    while src.find(";", i) < src.find("{", i):
        i = src.index(signature, i + 1)
    depth = 0
    for k in range(src.index("{", i), len(src)):
        depth += {"{": 1, "}": -1}.get(src[k], 0)
        if depth == 0:
            return src[i:k + 1]
    raise AssertionError("unbalanced braces after " + signature)


@needs_cc
def test_taken_over_the_games_own_entries_all_come_off(tmp_path):
    src = _rt()
    code = r"""#include <stdio.h>
#include <string.h>
#define OWN_MENU_MAX 12
static char own_order[OWN_MENU_MAX][16], own_hide[OWN_MENU_MAX][16];
static unsigned own_order_n, own_hide_n;
static unsigned long own_menu_sp, team_frame_sp;
static unsigned team_frame_at, team_frame_n;
static int msel_takeover;
static long pm_port_value(const char *k, long d)
{
    if (!strcmp(k, "comp_menu_end_index")) return 1;
    if (!strcmp(k, "comp_menu_index")) return 3;
    if (!strcmp(k, "comp_menu_challenge_0")) return 4;
    return d;
}
static void say(const char *f, ...) { (void)f; }
""" + "\n".join(_lift(src, s) for s in (
        "static int str_eq(", "static void str_copy(", "static void own_menu_list(", "static unsigned own_menu_index(",
        "static int own_menu_hidden(", "static void own_menu_arrange(")) + r"""
static void run(const char *what, unsigned long sp)
{
    unsigned list[9] = { 1, 3, 4 }, count = 3, k;
    own_menu_arrange(sp, list, &count, 0, -1);
    printf("%s %u:", what, count);
    for (k = 0; k < count; k++) printf(" %u", list[k]);
    printf("\n");
}
int main(void)
{
    own_menu_list("STANDARD,COMPETITION,CHALLENGE", own_hide, &own_hide_n);
    run("all-hidden", 100);              /* the old rule: one always stays - here all three as the game has them */
    own_hide_n = 0;
    msel_takeover = 1;
    run("takeover", 200);                /* taken over: none of the game's own left */
    return 0;
}
"""
    c = tmp_path / "t.c"
    c.write_text(code)
    exe = tmp_path / "t"
    subprocess.run([CC, "-w", "-o", str(exe), str(c)], check=True)
    out = subprocess.run([str(exe)], capture_output=True, text=True, check=True).stdout.splitlines()
    assert out == ["all-hidden 3: 1 3 4", "takeover 0:"]


def test_the_frame_takes_over_the_top():
    src = _rt()
    frame = src[src.index("static void challenge_menu_frame(pm_reg *r)\n{"):]
    frame = frame[:frame.index("\n}\n")]
    # PAD's entries are counted first: with none offered (the operator's rows) the game's own menu stays
    assert frame.index("own[n++] = k;") < frame.index("if (n || !msel_takeover) own_menu_arrange(")
    assert "the game's own start menu stays" in frame
    # BACK at the top closes the menu (the port's bit), the List and the BACK step at the top too
    assert "if (both && !frame_path[0] && msel_takeover && secs_at > 0)" in frame
    assert "*secs = -1;" in frame                                          # its countdown run out: the game closes it
    # the game opens every menu on one stack: a frame that stopped a second ago starts the next menu at its top
    assert "if (frame_ms && pm_ms() - (frame_ms & ~1ul) > 1000ul) frame_sp = 0;" in frame
    assert "(frame_path[0] || msel_takeover) && !leaving && flist_font()" in frame
    assert "if (!frame_path[0] && !msel_takeover) return 0;" in src          # fstyle_here: `fstyle |<style>` is the top
    assert 'str_starts(p, "takeover")' in src and "msel_coop_own_hidden = 1;                   /* co-op's own" in src


def test_an_entry_plays_competition():
    src = _rt()
    assert "#define FRAME_COMP_KIND 16u" in src and "FRAME_COOP_STOCK - 68" in src
    assert "FRAME_PLAYS_GAME(kind)) || style > 3u" in src                     # coopgame <path>|<name>|16|<style>
    pick = _lift(src, "static void frame_game_pick(unsigned *gpm, long slot_flag)")
    assert 'idx = pm_port_value("comp_menu_index", 0);' in pick and "fl = (long)msel_comp_flag;" in pick
    assert 'str_starts(p, "compflag ")' in src
    offered = _lift(src, "static int frame_coop_offered(int stock)")
    assert 'if (kind == FRAME_COMP_KIND) return pm_port_value("comp_menu_index", 0) > 0;' in offered


def test_godzilla_le_116_names_where_its_menu_counts_down():
    with open(LE_PORT, encoding="utf-8") as f:
        port = f.read()
    assert "value start_menu_secs_at     500" in port                  # sp+336+164 at the menu's frame
