# Issue #19: Voice help desk and 10-language check

## 1. What Was Solved

People can ask two questions about their card: "Is my card approved?" and "Where do I collect my badge?" The answers show as text. When the voice agent is set up, they can also ask by voice in the language of their card.

Not done yet: creating the agent in the Sarvam dashboard, placing the help desk on the two pages, and the 10-language check.

## 2. Approach & How It Was Solved

- `GET /api/voice-agent/status?cardId=...`: read-only answers for one card. It does not return the person's name or card details.
- `GET /api/voice-agent/session/...`: asks Sarvam for a one-time call link. Our API key stays on the server.
- `src/components/helpdesk/HelpDesk.tsx`: the help desk box. To use it on a page: `<HelpDesk cardId={cardId} />`.
- `src/lib/helpdesk/`: the answers and the call link.
- `src/vendor/sarvam-voice-agents.js`: the browser part of Sarvam's web SDK (MIT licence).

The page gives the answers to the agent when the call starts, so the agent does not have to look anything up.

### Agent setup in the Sarvam dashboard

1. Create an agent with all 10 languages and English.
2. Add three input variables: `event_name`, `approval_answer`, `pickup_answer`.
3. Tell the agent to answer only from these variables, in the caller's language, and to send any other question to the organiser.
4. Set a call limit of 3 minutes, then commit the agent.
5. Put the key and the three IDs in the `VOICE_AGENT_*` settings on Render.

## 3. Fallbacks & Edge Cases

- Events do not store a collection place. The help desk says so and sends people to the organiser. It never makes up a place.
- A flagged card gets the same answer as a pending card.
- If voice is not set up, the talk button is hidden. The text answers still work.
- If the microphone is blocked, no call is started, so nothing is spent.
- Calls cost money per minute. Limits: 5 calls an hour for one card, 10 in ten minutes from one address, 40 an hour in total. The page ends a call after 3 minutes.
- The call link route always uses our own agent, so nobody can use our key for another one.
- We copied the browser file of the SDK because its npm package also installs a package called `node`. That would replace the Node version the server runs on.

## 4. Verification & Proof

- `npm run lint`, `npm run typecheck`, `npm run build`: pass. `npm test`: 356 passed, 24 of them new.
- Checked in Chrome at phone size with test cards and a stand-in for Sarvam: approved card, pending card, unknown card, blocked microphone, failed call, call ended by the person, call ended by the agent.
- No real voice call has been made yet.
