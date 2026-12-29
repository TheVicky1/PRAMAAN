# Issue #19: Voice help desk and 10-language check

## 1. What Was Solved

People can ask two questions about their card: "Is my card approved?" and "Where do I collect my badge?" The answers show as text. When the voice agent is set up, they can also ask by voice in the language of their card.

The 10-language check was run on 29 Dec 2026. 8 of 10 languages pass. Telugu and Malayalam do not, because the name on the card is not spelled the way it was said. The table is in section 4.

## 2. Approach & How It Was Solved

- `GET /api/voice-agent/status?cardId=...`: read-only answers for one card. It does not return the person's name or card details.
- `GET /api/voice-agent/session/...`: asks Sarvam for a one-time call link. Our API key stays on the server.
- `src/components/helpdesk/HelpDesk.tsx`: the help desk box. It is on the page people see after sending a badge (`SentStep.tsx`) and on `/verify/[cardId]`.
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
- A real voice call was made on the deployed site on 29 Dec 2026. See "Live voice call" below.

### 10-language check (29 Dec 2026)

How it was run:

- A local build of `main` (`next build`, `next start`) with a local database. The Sarvam calls were real.
- The spoken input was made with Sarvam text to speech (Bulbul), one clip per language. This is synthetic speech, not people. Each clip says a name and a college in that language's own script.
- Each clip was posted to `/api/voice-intake` the way the browser posts it. Then `/api/read-back`, `/api/cards/confirm`, approve as the organiser (`PATCH /api/cards/[cardId]`), the `/verify/[cardId]` page, `/api/verify/[cardId]/audio` and `/api/voice-agent/status`.
- The event asked for two details: name and college.

| Language | What was said | Name on the card | Read-back | Verify page | Result |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Hindi `hi-IN` | मेरा नाम अनीता शर्मा है। मैं गवर्नमेंट आर्ट्स कॉलेज में पढ़ती हूँ। | अनीता शर्मा / Anita Sharma | audio made | name shown with `lang="hi"`, name audio made | Pass |
| Tamil `ta-IN` | என் பெயர் கார்த்திக் சுப்பிரமணியன். நான் அரசு கலைக் கல்லூரியில் படிக்கிறேன். | கார்த்திக் சுப்பிரமணியன் / Karthik Subramanian | audio made | `lang="ta"`, name audio made | Pass |
| Telugu `te-IN` | నా పేరు లక్ష్మి రెడ్డి. నేను ప్రభుత్వ డిగ్రీ కళాశాలలో చదువుతున్నాను. | లక్ష్మీరెడ్డి / Lakshmi Reddy | audio made | `lang="te"`, name audio made | Close, not a pass. The two words are joined into one and ి became ీ |
| Kannada `kn-IN` | ನನ್ನ ಹೆಸರು ಮಂಜುನಾಥ ಗೌಡ. ನಾನು ಸರ್ಕಾರಿ ಪದವಿ ಕಾಲೇಜಿನಲ್ಲಿ ಓದುತ್ತಿದ್ದೇನೆ. | ಮಂಜುನಾಥ ಗೌಡ / Manjunatha Gowda | audio made | `lang="kn"`, name audio made | Pass |
| Malayalam `ml-IN` | എന്റെ പേര് അനൂപ് നായർ. ഞാൻ ഗവൺമെന്റ് ആർട്സ് കോളേജിൽ പഠിക്കുന്നു. | അണു നായർ / Anoop Nair | audio made | `lang="ml"`, name audio made | Fail. The first name should be അനൂപ്. Same result on a second try |
| Bengali `bn-IN` | আমার নাম সৌমিত্র চট্টোপাধ্যায়। আমি প্রেসিডেন্সি কলেজে পড়ি। | সৌমিত্র চট্টোপাধ্যায় / Soumitra Chattopadhyay | audio made | `lang="bn"`, name audio made | Pass |
| Marathi `mr-IN` | माझे नाव स्नेहल कुलकर्णी आहे. मी फर्ग्युसन कॉलेजमध्ये शिकते. | स्नेहल कुलकर्णी / Snehal Kulkarni | audio made | `lang="mr"`, name audio made | Pass |
| Gujarati `gu-IN` | મારું નામ જિગ્નેશ પટેલ છે. હું ગુજરાત કોલેજમાં ભણું છું. | જિગ્નેશ પટેલ / Jignesh Patel | audio made | `lang="gu"`, name audio made | Pass |
| Punjabi `pa-IN` | ਮੇਰਾ ਨਾਮ ਹਰਪ੍ਰੀਤ ਕੌਰ ਹੈ। ਮੈਂ ਖਾਲਸਾ ਕਾਲਜ ਵਿੱਚ ਪੜ੍ਹਦੀ ਹਾਂ। | ਹਰਪ੍ਰੀਤ ਕੌਰ / Harpreet Kaur | audio made | `lang="pa"`, name audio made | Pass |
| Odia `od-IN` | ମୋ ନାମ ସୁଭାଷ ମହାନ୍ତି। ମୁଁ ରେଭେନ୍ସା କଲେଜରେ ପଢ଼ୁଛି। | ସୁଭାଷ ମହାନ୍ତି / Subhash Mohanty | audio made | `lang="or"`, name audio made | Pass |

What was the same in all 10:

- The intake answered 200 with a name in the right script and in English letters, and found the college. No detail was missing.
- The read-back came back as WAV audio, 550 to 680 KB.
- The card was saved as pending. Before approval the status route said not approved and the name audio answered 409.
- After approval the verify page answered 200 and showed the saved name inside a tag with the right `lang`. The name audio came back as `audio/wav`, 32 to 67 KB. The status route said `valid`.
- One language took 4 to 6 seconds from the clip to the last check.

Why Telugu and Malayalam are not right: for 8 of the 10 clips the speech to text wrote the name in English letters inside the sentence (for example `എൻ്റെ പേര് Anoop Nair.`). Only Tamil and Gujarati kept the name in their own script. When the name is in English letters, the name in native script is made by turning the English spelling back, not by copying what was said (`src/lib/intake/voice-pipeline.ts`, `nativeNameFromTranscript` and `transliterate`). That gave the right spelling for 6 names and the wrong one for these 2. The read-back says the name aloud and the check page shows it, so the person can still fix it by voice or by typing before sending.

Smaller things seen:

- The read-back in Telugu and Kannada says the label as `college:` in English.
- The read-back in Hindi and Marathi turns "Government Arts College" and "Ferguson College" into महाविद्यालय. The card itself keeps the college as it was heard.
- In Telugu and Kannada the college on the card is in native script. In the other 8 it is in English letters.

Odia was also done once in Chrome at phone size, with the same clip played as the microphone: choose Odia, speak, check, send, approve, open the verify page. The name audio loaded there too. The read-back sound on the check page was not played in this run, because the badge was sent before the sound had loaded.

![Odia badge on the check page](screenshots/issue-19/odia-check-step.jpg)
![Odia card on the verify page after approval](screenshots/issue-19/odia-verify-approved.jpg)

Not checked:

- Real people speaking. Synthetic speech is clear and has no background noise, so this is the easy case.
- Nobody listened to the read-back or name audio files. The check was that audio came back, not that it sounds right.
- One name for each language.
- Voice correction, the letter upload and the voice agent call.
- The deployed site. This was a local build.

### Live voice call (29 Dec 2026)

Run once on https://getpramaan.onrender.com, on the verify page of an approved test card (a Marathi card), in Chrome at phone size. The microphone was a recorded clip asking "Is my card approved?" in English.

- The text answers showed for both questions. `/api/voice-agent/status` answered 200 for the card, 404 for an unknown id and 400 for a bad id. It returns no name and no card details.
- "Ask by voice" was shown, so the four `VOICE_AGENT_*` settings are in place on Render.
- The call link route answered 200 and the call connected in about a second. The agent started speaking about a second after the press.
- Sarvam's transcript of the call: "Is my card approved?" then "Hi, this is Shubh from PRAMAAN. Yes, your card is approved. Do you need help with anything else?"
- "End call" closed the call at once and the button went back to "Ask by voice". No errors on the page.
- Without a card id the call link route answers 400, from another site 403, and for an unknown card 404. None of these reach Sarvam.

Things to fix or know:

- The agent in the Sarvam dashboard has a default value for a `user_name` variable. Our page does not send a name, so the agent could greet a caller by that default name. It did not in this call. The default should be cleared in the dashboard.
- The line under the button stayed on "Speaking…" for most of the call, also while the agent was silent.
- The agent answered in English because the question was in English. A question in an Indian language was not tried by voice.

Not checked by voice: "Where do I collect my badge?", a pending or revoked card, the 3-minute limit, the call limits, and the help desk on the page shown after sending a badge. The call was run without speakers, so nobody heard the agent; the audio and the transcript arrived.
