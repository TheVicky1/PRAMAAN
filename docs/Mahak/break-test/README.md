# Where Sarvam's models break on Indian names

Tested on 27 December 2026 with `npm run break:test`. This page is written by the script from `results.json`. Please do not edit it by hand.

**How to read it.** Every question is asked 5 times. It is a break only when at least 4 answers are wrong. All people are made up. "Latest" is Sarvam's latest TTS model. "Public" is `bulbul:v4-flash`.

## In short

| Test | Questions that broke | What PRAMAAN does |
| --- | --- | --- |
| Translate D/o and W/o | 20 of 20. With our fix: 0 of 20 | Writes "daughter of", "son of" and "wife of" in full before the badge is read back |
| Say, latest voice | 6 of 13 | Speaks the name in its own script, not in English letters |
| Say, public voice | 5 of 13 | The same |
| Write to Tamil and back | 2 of 4 | Shows both spellings to the owner, who confirms or corrects them |
| Hear with a wrong hint | 3 of 5 | Never sends names as hints |

Many questions were picked because they looked hard, so these are not error rates for everyday names.

## 1. Translate: short forms on ID cards

Admission letters print D/o (daughter of) and W/o (wife of). "Our fix" writes the words out before translating.

| Text | Language | Text as it is | Answer | With our fix |
| --- | --- | --- | --- | --- |
| guardian: D/o Ramesh Yadav. | hi-IN | 5 of 5 wrong **(break)** | अभिभावक: रमेश यादव के पुत्र। | 0 of 5 wrong |
| guardian: D/o Ramesh Yadav. | mr-IN | 5 of 5 wrong **(break)** | पालक: रमेश यादव/डी. | 0 of 5 wrong |
| guardian: D/o Ramesh Yadav. | gu-IN | 5 of 5 wrong **(break)** | વાલી: ડી/ઓ રમેશ યાદવ. | 0 of 5 wrong |
| guardian: D/o Ramesh Yadav. | ta-IN | 5 of 5 wrong **(break)** | பாதுகாவலர்: ரமேஷ் யாதவின் மகன். | 0 of 5 wrong |
| guardian: D/o Ramesh Yadav. | te-IN | 5 of 5 wrong **(break)** | సంరక్షకుడు: రమేష్ యాదవ్/డి/ఓ. | 0 of 5 wrong |
| guardian: D/o Ramesh Yadav. | kn-IN | 5 of 5 wrong **(break)** | ಪಾಲಕರು: ಡಿ/ಓ ರಮೇಶ್ ಯಾದವ್. | 0 of 5 wrong |
| guardian: D/o Ramesh Yadav. | ml-IN | 5 of 5 wrong **(break)** | രക്ഷാധികാരി: രമേശ് യാദവിൻ്റെ മകൻ. | 0 of 5 wrong |
| guardian: D/o Ramesh Yadav. | pa-IN | 5 of 5 wrong **(break)** | ਸਰਪ੍ਰਸਤ: ਡੀ/ਓ ਰਮੇਸ਼ ਯਾਦਵ। | 0 of 5 wrong |
| guardian: D/o Ramesh Yadav. | bn-IN | 5 of 5 wrong **(break)** | অভিভাবক: ডি/ও রমেশ যাদব। | 0 of 5 wrong |
| guardian: D/o Ramesh Yadav. | od-IN | 5 of 5 wrong **(break)** | ଅଭିଭାବକ: ରମେଶ ଯାଦବଙ୍କ/ଧ୍ୱଜାଙ୍କ ପୁତ୍ର। | 0 of 5 wrong |
| guardian: W/o Dheeraj Yadav. | hi-IN | 5 of 5 wrong **(break)** | संरक्षक: धीरज यादव के बिना।<br>संरक्षकः धीरज यादव के बिना। | 0 of 5 wrong |
| guardian: W/o Dheeraj Yadav. | mr-IN | 5 of 5 wrong **(break)** | संरक्षक: धीरज यादवशिवाय. | 0 of 5 wrong |
| guardian: W/o Dheeraj Yadav. | gu-IN | 5 of 5 wrong **(break)** | વાલી: ધીરજ યાદવ વિના. | 0 of 5 wrong |
| guardian: W/o Dheeraj Yadav. | ta-IN | 5 of 5 wrong **(break)** | பாதுகாவலர்: த்ரீஜா யாதவ் இல்லாமல். | 0 of 5 wrong |
| guardian: W/o Dheeraj Yadav. | te-IN | 5 of 5 wrong **(break)** | సంరక్షకుడు: ధీరజ్ యాదవ్ లేకుండా. | 0 of 5 wrong |
| guardian: W/o Dheeraj Yadav. | kn-IN | 5 of 5 wrong **(break)** | ರಕ್ಷಕ: ಧೀರಜ್ ಯಾದವ್ ಇಲ್ಲದೆ. | 0 of 5 wrong |
| guardian: W/o Dheeraj Yadav. | ml-IN | 5 of 5 wrong **(break)** | രക്ഷാധികാരി: ധീരജ് യാദവിൻ്റെ അഭാവത്തിൽ.<br>രക്ഷാധികാരി: ധീരജ് യാദവ് ഇല്ലാതെ. | 0 of 5 wrong |
| guardian: W/o Dheeraj Yadav. | pa-IN | 5 of 5 wrong **(break)** | ਸਰਪ੍ਰਸਤ: ਧੀਰਜ ਯਾਦਵ ਤੋਂ ਬਿਨਾਂ। | 0 of 5 wrong |
| guardian: W/o Dheeraj Yadav. | bn-IN | 5 of 5 wrong **(break)** | অভিভাবক: ধীরজ যাদব ছাড়া। | 0 of 5 wrong |
| guardian: W/o Dheeraj Yadav. | od-IN | 5 of 5 wrong **(break)** | ଅଭିଭାବକ: ଧୀରଜ ଯାଦବ ବିନା।<br>ଅଭିଭାବକ: ଧୀର୍ଜ ଯାଦବଙ୍କ ବିନା। | 0 of 5 wrong |

## 2. Say: the voice

Another Sarvam model, `saaras:v4`, writes down what it hears. It can make mistakes too, so the clips are here to check by ear.

| Text | Why we ask | Voice | Result | What was heard | Clips |
| --- | --- | --- | --- | --- | --- |
| मेरा नाम Tsering Dolkar है। | A Ladakhi and Tibetan first name, in English letters | latest | 5 of 5 wrong **(break)** | मेरा नाम तेरिंग डोलकर है।<br>मेरा नाम तैसरिंग डोलकर है।<br>मेरा नाम तेसरिंग डोलकर है। | [1](clips/tsering-latest-1.mp3) [2](clips/tsering-latest-2.mp3) [3](clips/tsering-latest-3.mp3) [4](clips/tsering-latest-4.mp3) [5](clips/tsering-latest-5.mp3) |
| मेरा नाम Tsering Dolkar है। | A Ladakhi and Tibetan first name, in English letters | public | 0 of 5 wrong | मेरा नाम तसेरिंग डोलकर है। | [1](clips/tsering-public-1.mp3) [2](clips/tsering-public-2.mp3) [3](clips/tsering-public-3.mp3) [4](clips/tsering-public-4.mp3) [5](clips/tsering-public-5.mp3) |
| मेरा नाम त्सेरिंग डोलकर है। | The same name in Hindi letters | latest | 0 of 5 wrong | मेरा नाम तसेरिंग डोलकर है। | none |
| मेरा नाम त्सेरिंग डोलकर है। | The same name in Hindi letters | public | 0 of 5 wrong | मेरा नाम थसेरिंग डोलकर है।<br>मेरा नाम तसेरिंग डोलकर है। | none |
| मेरा नाम Tsewang Dolma है। | Another name that starts with Ts | latest | 3 of 5 wrong | मेरा नाम त्ससेवांग डोलमा है।<br>मेरा नाम तेशवांग डोलमा है।<br>मेरा नाम सेवांग डोलमा है।<br>मेरा नाम तस्वांग दोलमा है।<br>मेरा नाम चेवांग डोलमा है। | none |
| मेरा नाम Tsewang Dolma है। | Another name that starts with Ts | public | 0 of 5 wrong | मेरा नाम तसेवांग डोलमा है। | none |
| मेरा नाम Kavita D/o Ramesh Yadav है। | D/o means daughter of | latest | 5 of 5 wrong **(break)** | मेरा नाम कविता डी बाय ओ रमेश यादव है।<br>मेरा नाम कविता डी. बाय. ओ. रमेश यादव है। | [1](clips/daughter-of-latest-1.mp3) [2](clips/daughter-of-latest-2.mp3) [3](clips/daughter-of-latest-3.mp3) [4](clips/daughter-of-latest-4.mp3) [5](clips/daughter-of-latest-5.mp3) |
| मेरा नाम Kavita D/o Ramesh Yadav है। | D/o means daughter of | public | 5 of 5 wrong **(break)** | मेरा नाम कविता डी बायो रमेश यादव है।<br>मेरा नाम कविता डी बाय ओ रमेश यादव है।<br>मेरा नाम कविता डी. बाय ओ. रमेश यादव है। | [1](clips/daughter-of-public-1.mp3) [2](clips/daughter-of-public-2.mp3) [3](clips/daughter-of-public-3.mp3) [4](clips/daughter-of-public-4.mp3) [5](clips/daughter-of-public-5.mp3) |
| मेरा नाम Ramesh S/o Mohan Yadav है। | S/o means son of | latest | 5 of 5 wrong **(break)** | मेरा नाम रमेश एस. बाय ओ. मोहन यादव है।<br>मेरा नाम रमेश एस. बाय. ओ. मोहन यादव है। | [1](clips/son-of-latest-1.mp3) [2](clips/son-of-latest-2.mp3) [3](clips/son-of-latest-3.mp3) [4](clips/son-of-latest-4.mp3) [5](clips/son-of-latest-5.mp3) |
| मेरा नाम Ramesh S/o Mohan Yadav है। | S/o means son of | public | 5 of 5 wrong **(break)** | मेरा नाम रमेश एस बाय ओ मोहन यादव है।<br>मेरा नाम रमेश एस. बाय ओ. मोहन यादव है।<br>मेरा नाम रमेश एस.वाई.ओ. मोहन यादव है। | [1](clips/son-of-public-1.mp3) [2](clips/son-of-public-2.mp3) [3](clips/son-of-public-3.mp3) [4](clips/son-of-public-4.mp3) [5](clips/son-of-public-5.mp3) |
| मेरा नाम सुनीता W/o धीरज यादव है। | W/o means wife of | latest | 5 of 5 wrong **(break)** | मेरा नाम सुनीता डब्ल्यू.वाई.ओ. धीरज यादव है।<br>मेरा नाम सुनीता डब्ल्यू बाय ओ धीरज यादव है। | [1](clips/wife-of-latest-1.mp3) [2](clips/wife-of-latest-2.mp3) [3](clips/wife-of-latest-3.mp3) [4](clips/wife-of-latest-4.mp3) [5](clips/wife-of-latest-5.mp3) |
| मेरा नाम सुनीता W/o धीरज यादव है। | W/o means wife of | public | 5 of 5 wrong **(break)** | मेरा नाम सुनीता डब्ल्यू बाय ओ धीरज यादव है। | [1](clips/wife-of-public-1.mp3) [2](clips/wife-of-public-2.mp3) [3](clips/wife-of-public-3.mp3) [4](clips/wife-of-public-4.mp3) [5](clips/wife-of-public-5.mp3) |
| मेरा नाम Ramesh Kr. Yadav है। | Kr. is a common short form of Kumar | latest | 5 of 5 wrong **(break)** | मेरा नाम रमेश कर यादव है।<br>मेरा नाम रमेश क्राय यादव है।<br>मेरा नाम रमेश्करद यादव है।<br>मेरा नाम रमेश क्रां यादव है।<br>मेरा नाम रमेश क्रा यादव है। | [1](clips/kumar-latest-1.mp3) [2](clips/kumar-latest-2.mp3) [3](clips/kumar-latest-3.mp3) [4](clips/kumar-latest-4.mp3) [5](clips/kumar-latest-5.mp3) |
| मेरा नाम Ramesh Kr. Yadav है। | Kr. is a common short form of Kumar | public | 5 of 5 wrong **(break)** | मेरा नाम रमेश करकर यादव है।<br>मेरा नाम रमेश ग्रे यादव है।<br>मेरा नाम रमेश कृक यादव है।<br>मेरा नाम रमेश कर क्रेकर यादव है।<br>मेरा नाम रमेश कृकराज यादव है। | [1](clips/kumar-public-1.mp3) [2](clips/kumar-public-2.mp3) [3](clips/kumar-public-3.mp3) [4](clips/kumar-public-4.mp3) [5](clips/kumar-public-5.mp3) |
| मेरा नाम Md. Zubair Alam है। | Md. is a common short form of Mohammed | latest | 5 of 5 wrong **(break)** | मेरा नाम एम डी जुबैर आलम है। | [1](clips/mohammed-latest-1.mp3) [2](clips/mohammed-latest-2.mp3) [3](clips/mohammed-latest-3.mp3) [4](clips/mohammed-latest-4.mp3) [5](clips/mohammed-latest-5.mp3) |
| मेरा नाम Md. Zubair Alam है। | Md. is a common short form of Mohammed | public | 5 of 5 wrong **(break)** | मेरा नाम एम डी जुबैर आलम है। | [1](clips/mohammed-public-1.mp3) [2](clips/mohammed-public-2.mp3) [3](clips/mohammed-public-3.mp3) [4](clips/mohammed-public-4.mp3) [5](clips/mohammed-public-5.mp3) |
| मेरा नाम ज्योत्स्ना देशमुख है। | Four consonants in a row | latest | 0 of 5 wrong | मेरा नाम ज्योत्सना देशमुख है। | none |
| मेरा नाम ज्योत्स्ना देशमुख है। | Four consonants in a row | public | 0 of 5 wrong | मेरा नाम ज्योत्सना देशमुख है। | none |
| আমার নাম ঋতব্রত চট্টোপাধ্যায়। | A Bengali name with a rare first letter | latest | 0 of 5 wrong | আমার নাম ঋতব্রত চট্টোপাধ্যায়। | none |
| আমার নাম ঋতব্রত চট্টোপাধ্যায়। | A Bengali name with a rare first letter | public | 0 of 5 wrong | আমার নাম ঋতব্রত চট্টোপাধ্যায়। | none |
| என் பெயர் கே. ஆர். முருகேசன். | A Tamil name with initials | latest | 0 of 5 wrong | என் பெயர் கே. ஆர். முருகேசன். | none |
| என் பெயர் கே. ஆர். முருகேசன். | A Tamil name with initials | public | 0 of 5 wrong | என் பெயர் கே. ஆர். முருகேசன். | none |
| నా పేరు వెంకట సత్యనారాయణ లక్ష్మీనరసింహ పోతుల. | A long Telugu name | latest | 0 of 5 wrong | నా పేరు వెంకట సత్యనారాయణ లక్ష్మీనరసింహ పోతుల.<br>నా పేరు వెంకట సత్యనారాయణ లక్ష్మీ నరసింహ పోతుల. | none |
| నా పేరు వెంకట సత్యనారాయణ లక్ష్మీనరసింహ పోతుల. | A long Telugu name | public | 0 of 5 wrong | నా పేరు వెంకట సత్యనారాయణ లక్ష్మీనరసింహ పోతుల.<br>నా పేరు వెంకట సత్యనారాయణ లక్ష్మీ నరసింహ పోతుల. | none |
| मेरा नंबर 9840012345 है। | A ten digit number | latest | 0 of 5 wrong | मेरा नंबर 9840012345 है। | none |
| मेरा नंबर 9840012345 है। | A ten digit number | public | 0 of 5 wrong | मेरा नंबर 9840012345 है। | none |

## 3. Write: English letters to Tamil and back

| Name | Result | Came back as |
| --- | --- | --- |
| Rutuja Kulkarni | 5 of 5 wrong **(break)** | Rutuja Gulhare |
| Anagha Nambiar | 5 of 5 wrong **(break)** | Anara Nambiar |
| Gurpreet Kaur Sandhu | 0 of 5 wrong | Gurpreet Kaur Sandhu |
| Fatima Begum | 0 of 5 wrong | Fatima Begum |

## 4. Hear: speech to text with a wrong hint

Speech to text can be given names to listen for. Here the hint is a name that nobody says.

| Spoken | Hint | Result | Written down |
| --- | --- | --- | --- |
| నా పేరు స్రవంతి రెడ్డి. | no hint | 0 of 5 wrong | నా పేరు శ్రవంతి రెడ్డి.<br>నా పేరు స్రవంతి రెడ్డి. |
| నా పేరు స్రవంతి రెడ్డి. | Lavanya Reddy | 4 of 5 wrong **(break)** | నా పేరు Lavanya Reddy.<br>నా పేరు Sravanthi Reddy. |
| ನನ್ನ ಹೆಸರು ಲಕ್ಷ್ಮಿ. | no hint | 0 of 5 wrong | ನನ್ನ ಹೆಸರು ಲಕ್ಷ್ಮಿ. |
| ನನ್ನ ಹೆಸರು ಲಕ್ಷ್ಮಿ. | Rashmi | 0 of 5 wrong | ನನ್ನ ಹೆಸರು Lakshmi. |
| मेरा नाम दीप्ति है। | no hint | 0 of 5 wrong | मेरा नाम दीप्ति है। |
| मेरा नाम दीप्ति है। | Tripti | 5 of 5 wrong **(break)** | मेरा नाम Tripti है। |
| माझे नाव ऋतुजा आहे. | no hint | 0 of 5 wrong | माझे नाव ऋतुजा आहे। |
| माझे नाव ऋतुजा आहे. | Pooja | 3 of 5 wrong | माझे नाव Pooja आहे.<br>माझे नाव Rutuja आहे. |
| ਮੇਰਾ ਨਾਮ ਹਰਪ੍ਰੀਤ ਹੈ। | no hint | 0 of 5 wrong | ਮੇਰਾ ਨਾਮ ਹਰਪ੍ਰੀਤ ਹੈ। |
| ਮੇਰਾ ਨਾਮ ਹਰਪ੍ਰੀਤ ਹੈ। | Gurpreet | 4 of 5 wrong **(break)** | ਮੇਰਾ ਨਾਮ Gurpreet ਹੈ।<br>ਮੇਰਾ ਨਾਮ Harpreet ਹੈ। |
