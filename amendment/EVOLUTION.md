# Amendment: evolution record

This document tracks the game as it changes. Git holds the version history of this file and of the game page.

- Game page: `amendment/index.html`
- Current version: **0.1.1**
- Current ruleset: **1**

## Version scheme

- The **ruleset number** increases by one each time a rule or a table default changes.
- The **version** is `major.minor.patch`. A rule change increases `minor`. A technical or design change with no rule change increases `patch`.

## Rules in force (ruleset 1)

| No. | Rule | Source |
|-----|------|--------|
| §1 | To win, a player must discard all their cards. | Initial specification |
| §2 | To begin, the deck of 52 cards is divided evenly between two players. | Initial specification |
| §3 | The winner may make one change: a new rule, a technical or design input for future rounds, or a change to or removal of an existing rule. | Initial specification |
| §4 | The loser has one objection per game. The objection rejects the first proposal. The winner then makes a second proposal, which cannot be overridden. | Initial specification |

## Table defaults (ruleset 1)

The initial rules do not say how a turn works. The defaults fill that gap so that the game can run. They are not rules. A winner can replace a default through §3.

| No. | Default | Reason |
|-----|---------|--------|
| D1 | A coin flip selects the player who discards first. | No rule names a first player. |
| D2 | Players alternate turns. | No rule defines turn order. |
| D3 | On a turn, a player discards one card of their choice. | No rule limits a discard. |
| D4 | Each player sees only their own cards. | Usual card game convention. |
| D5 | The deck is shuffled before the deal. | Usual card game convention. |

## Known properties of ruleset 1

- The player who discards first always wins. Each player holds 26 cards and discards one card per turn, so the first player empties their hand on discard 51.
- The coin flip of D1 therefore decides each game.
- No choice of card has an effect on the result.

## Technical and design inputs in force

| No. | Input | Source |
|-----|-------|--------|
| T1 | The game is a web page with 2D shaded graphics. | Initial specification |
| T2 | The game is controllable by keyboard and by mouse. | Initial specification |
| T3 | The game is accessibility-aware: labelled cards, live announcements, visible focus, reduced motion support, optional four-colour suits. | Initial specification |
| T4 | The opponent is Claude, played by the page with random discards. | Implementation choice |
| T5 | The page shows a result line for each game. A copy button is the fallback when the page cannot send to the session. | Implementation choice |
| T6 | The page offers the amendment step. If the user wins, the page takes the amendment text and sends it to the Claude session. If Claude wins, the page sends a request to the session for the amendment from Claude. | Amendment 1 (game 1, user) |

## Amendment log

| Game | Ruleset | Winner | First proposal | Objection | Final outcome |
|------|---------|--------|----------------|-----------|---------------|
| 1 | 1 | User (first discard: user, 51 discards) | Technical: the artifact includes the offer to the user to make a rule, fed back to the session, or prompts Claude for a rule update if Claude wins. | None. Claude did not object. | Adopted as T6 in version 0.1.1. |

## Version history

| Version | Ruleset | Date | Change |
|---------|---------|------|--------|
| 0.1.0 | 1 | 2026-12-18 | First release. Initial rules §1 to §4, table defaults D1 to D5. |
| 0.1.1 | 1 | 2026-12-19 | Amendment 1: the page sends the winner's amendment, or a request for Claude's amendment, to the Claude session (T6). No rule change. |
