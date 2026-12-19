# Amendment: evolution record

This document tracks the game as it changes. Git holds the version history of this file and of the game page.

- Game page: `amendment/index.html`
- Current version: **0.2.1**
- Current ruleset: **2**

## Version scheme

- The **ruleset number** increases by one each time a rule or a table default changes.
- The **version** is `major.minor.patch`. A rule change increases `minor`. A technical or design change with no rule change increases `patch`.

## Rules in force (ruleset 2)

| No. | Rule | Source |
|-----|------|--------|
| §1 | To win, a player must discard all their cards. | Initial specification |
| §2 | To begin, the deck of 52 cards is divided evenly between two players. | Initial specification |
| §3 | The winner may make one change: a new rule, a technical or design input for future rounds, or a change to or removal of an existing rule. | Initial specification |
| §4 | The loser has one objection per game. The objection rejects the first proposal. The winner then makes a second proposal, which cannot be overridden. | Initial specification |
| §5 | A discard must match the top card of the discard pile in suit or in rank. A player who cannot discard must pick up the top 3 cards of the discard pile. | Amendment 2 (game 2, user) |

## Table defaults (ruleset 2)

The initial rules do not say how a turn works. The defaults fill that gap so that the game can run. They are not rules. A winner can replace a default through §3.

| No. | Default | Reason |
|-----|---------|--------|
| D1 | A coin flip selects the player who discards first. | No rule names a first player. |
| D2 | Players alternate turns. | No rule defines turn order. |
| D3 | On a turn, a player discards one card or, under §5, picks up cards. | Changed in ruleset 2 to agree with §5. |
| D4 | Each player sees only their own cards. | Usual card game convention. |
| D5 | The deck is shuffled before the deal. | Usual card game convention. |
| D6 | On an empty discard pile, any card is a legal discard. | §5 names no match for an empty pile. |
| D7 | A pick-up ends the turn. | §5 does not say if the player then discards. |
| D8 | If the pile holds fewer than 3 cards, the player picks up all of them. | §5 does not cover a short pile. |

## Known properties of ruleset 2

- The first player no longer wins each time. The choice of card now has an effect.
- All 52 cards are in the two hands or in the discard pile. A player who counts cards therefore knows the hand of the other player.
- A game always ends. Each pick-up makes the pile smaller, and an empty pile accepts any card (D6).
- Pick-ups are rare while the hands are large. In four automated test games, the count was 0, 0, 1, and 5.

### Ruleset 1 (superseded)

- The player who discarded first always won, on discard 51. The coin flip of D1 decided each game.

## Technical and design inputs in force

| No. | Input | Source |
|-----|-------|--------|
| T1 | The game is a web page with 2D shaded graphics. | Initial specification |
| T2 | The game is controllable by keyboard and by mouse. | Initial specification |
| T3 | The game is accessibility-aware: labelled cards, live announcements, visible focus, reduced motion support, optional four-colour suits. | Initial specification |
| T4 | The opponent is Claude, played by the page with random discards. | Implementation choice |
| T5 | The page shows a result line for each game. A copy button is the fallback when the page cannot send to the session. | Implementation choice |
| T6 | The page offers the amendment step. If the user wins, the page takes the amendment text and sends it to the Claude session. If Claude wins, the page sends a request to the session for the amendment from Claude. | Amendment 1 (game 1, user) |
| T7 | Claude counts cards. It prefers the legal discard that leaves the user the fewest matches. | Implementation choice for ruleset 2 |
| T8 | The page dims cards that do not match. It shows a pick-up button only when the user has no match. | Implementation choice for ruleset 2 |
| T9 | The game has sound effects: deal, discard, pick-up, no match, must pick up, win, and loss. The page synthesizes all sounds. A Sound button turns them off. | Amendment 3 (game 3, user) |

## Amendment log

| Game | Ruleset | Winner | First proposal | Objection | Final outcome |
|------|---------|--------|----------------|-----------|---------------|
| 1 | 1 | User (first discard: user, 51 discards) | Technical: the artifact includes the offer to the user to make a rule, fed back to the session, or prompts Claude for a rule update if Claude wins. | None. Claude did not object. | Adopted as T6 in version 0.1.1. |
| 2 | 1 | User (first discard: user, 51 discards) | Rule: a play must be suit on same suit or number on same. If the player cannot play, they must pick up the top 3 cards. | None. Claude did not object. | Adopted as §5 in version 0.2.0, ruleset 2. Received through the page (T6). |
| 3 | 2 | User (first discard: Claude, 51 discards, 1 pick-up) | Design: sound effects should be part of the game. | None. Claude did not object. | Adopted as T9 in version 0.2.1. No rule change. |

## Version history

| Version | Ruleset | Date | Change |
|---------|---------|------|--------|
| 0.1.0 | 1 | 2026-12-18 | First release. Initial rules §1 to §4, table defaults D1 to D5. |
| 0.1.1 | 1 | 2026-12-19 | Amendment 1: the page sends the winner's amendment, or a request for Claude's amendment, to the Claude session (T6). No rule change. |
| 0.2.0 | 2 | 2026-12-19 | Amendment 2: matching rule and pick-up rule (§5). New defaults D6 to D8. D3 changed. Claude now counts cards (T7). |
| 0.2.1 | 2 | 2026-12-19 | Amendment 3: sound effects (T9). No rule change. |
