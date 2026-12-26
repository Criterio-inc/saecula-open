#!/usr/bin/env python3
"""Lägger berättelserna i data/events.json och deras texter i språkfilerna. Körs om när texterna ändras; andra händelser rörs inte."""
import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
def cost(**k): return k
def m(modifier, amount, years): return {'kind': 'modifier', 'modifier': modifier, 'amount': amount, 'days': years * 365}
def v(kind, amount): return {'kind': kind, 'amount': amount}
def loyal(group, amount): return {'kind': 'loyalty', 'group': group, 'amount': amount}
def power(track, amount): return {'kind': 'power', 'track': track, 'amount': amount}
def flag(f): return {'kind': 'flag', 'flag': f}
OWN, UNION, CLAIM = {'kind': 'crown', 'choice': 'own'}, {'kind': 'crown', 'choice': 'union'}, {'kind': 'claim'}
E = []
def story(id, title, body, options, weight=1, once=False, cool=3650, **cond):
    E.append((id, title, body, options, weight, once, cool, cond))

# Tronskiften -------------------------------------------------------------
story('throne-heir', ('Ett tronskifte', 'A new reign'),
 ('{previous} är död. Sorgen har varat i tre dygn, och nu väntar {ruler} på att tas i ed. Rådet vill veta hur stor högtiden ska bli.',
  '{previous} is dead. The mourning has lasted three days, and now {ruler} waits to take the oath. The council asks how grand the occasion should be.'),
 [(('Bjud in hela riket', 'Invite the whole realm'), cost(months=2.5), [v('legitimacy', 12), v('prestige', 5)]),
  (('Håll det stilla', 'Keep it quiet'), {}, [v('legitimacy', 4)]),
  (('Bekräfta adelns gamla friheter', 'Confirm the old freedoms of the nobility'), {}, [loyal('nobility', 12), v('legitimacy', 6), v('autonomy', 4)])], trigger='succession')
story('throne-child', ('Ett barn på tronen', 'A child on the throne'),
 ('{previous} är död och {ruler} är ännu ett barn. {regent} ska styra tills vidare, men alla vid bordet vill ha ett ord med i laget.',
  '{previous} is dead and {ruler} is still a child. {regent} will govern for now, but everyone at the table wants a say.'),
 [(('Låt rådet styra tillsammans', 'Let the council govern together'), {}, [v('stability', 1), v('autonomy', 5)]),
  (('Ge förmyndaren fria händer', 'Give the regent a free hand'), {}, [power('administration', 40), loyal('nobility', -8)]),
  (('Visa barnet för folket', 'Show the child to the people'), cost(months=1.5), [v('legitimacy', 12), loyal('rural', 6)])], trigger='minor')
story('throne-empty', ('Tronen stod tom', 'The throne stood empty'),
 ('{previous} lämnade ingen arvinge. Efter långa nätter har stormännen enats om {ruler}, av en annan ätt. Alla är inte nöjda.',
  '{previous} left no heir. After long nights the great men have agreed on {ruler}, of another family. Not everyone is content.'),
 [(('Köp de missnöjda', 'Buy the discontented'), cost(months=4.0), [loyal('nobility', 12), v('stability', 1), v('legitimacy', 8)]),
  (('Kräv trohetsed av var och en', 'Demand an oath from each of them'), cost(military=40), [v('legitimacy', 14), loyal('nobility', -6)]),
  (('Låt dem muttra', 'Let them mutter'), {}, [v('unrest', 4)])], trigger='contested')
story('new-leader', ('Ett nytt namn på sigillet', 'A new name on the seal'),
 ('{previous} är borta. {ruler} har valts och tar emot nycklarna. Den första veckan avgör vilka som får sitta närmast.',
  '{previous} is gone. {ruler} has been chosen and receives the keys. The first week decides who gets to sit closest.'),
 [(('Behåll de gamla rådgivarna', 'Keep the old advisers'), {}, [v('stability', 1), power('administration', 15)]),
  (('Släpp in nya röster', 'Let new voices in'), {}, [loyal('burghers', 8), loyal('guilds', 6), power('diplomacy', 20)])], trigger='election')
story('union-throne-sweden', ('Vem ska ha Sveriges krona?', 'Who shall have the Swedish crown?'),
 ('{previous} är död. Danmark har redan enats om {ruler} och skickat bud norrut. Men i Stockholm höjs röster för en egen kung, och Karl Knutsson har många vänner i rådet.',
  '{previous} is dead. Denmark has already agreed on {ruler} and sent word north. But in Stockholm voices call for a king of their own, and Charles Canutesson has many friends in the council.'),
 [(('Välj en egen kung', 'Choose our own king'), {}, [OWN, v('prestige', 10), loyal('nobility', 6)]),
  (('Hylla {ruler}', 'Acclaim {ruler}'), {}, [UNION, loyal('burghers', 8), v('legitimacy', 6)]),
  (('Hylla {ruler}, men på våra villkor', 'Acclaim {ruler}, but on our terms'), cost(diplomacy=40), [UNION, v('legitimacy', 10), loyal('nobility', 8), m('administration', 0.05, 5)])], trigger='crown', countries=['sweden'])
story('union-throne-norway', ('Bud från Danmark', 'Word from Denmark'),
 ('{previous} är död. Ett skepp har kommit med brev: danskarna har valt {ruler} och räknar med Norge. Några i rådet frågar varför valet alltid ska hållas någon annanstans.',
  '{previous} is dead. A ship has arrived with letters: the Danes have chosen {ruler} and count on Norway. Some in the council ask why the choice is always made elsewhere.'),
 [(('Välj en egen kung', 'Choose our own king'), {}, [OWN, v('prestige', 8), loyal('nobility', 4)]),
  (('Hylla {ruler}', 'Acclaim {ruler}'), {}, [UNION, v('stability', 1), v('legitimacy', 6)])], trigger='crown', countries=['norway', 'denmark'])
story('union-broken', ('Unionen spricker', 'The union breaks'),
 ('Ett av unionens riken har valt en egen kung. Adeln minns ederna från Kalmar och vill se rustningar. Köpmännen vill helst se skeppen gå som vanligt.',
  'One of the realms of the union has chosen a king of its own. The nobles remember the oaths of Kalmar and want armour. The merchants would rather see the ships sail as usual.'),
 [(('Kräv kronan tillbaka', 'Claim the crown back'), {}, [CLAIM, v('prestige', 5), loyal('nobility', 6)]),
  (('Låt dem gå', 'Let them go'), {}, [v('prestige', -5), loyal('burghers', 8), power('diplomacy', 25)])], trigger='crown-lost')

# Unionens kedja ----------------------------------------------------------
story('union-bailiffs', ('Fogden på slottet', 'The bailiff in the castle'),
 ('Unionskungens fogde tar ut skatten två gånger och kallar det ett missförstånd. Bönderna i {place} har gömt säden och skickat tre man till rådet.',
  'The union king’s bailiff collects the tax twice and calls it a misunderstanding. The farmers of {place} have hidden their grain and sent three men to the council.'),
 [(('Skriv till kungen', 'Write to the king'), cost(diplomacy=20), [v('unrest', -4), flag('union-grievance')]),
  (('Byt ut fogden på egen hand', 'Replace the bailiff ourselves'), {}, [loyal('rural', 10), v('legitimacy', -4), flag('union-grievance')]),
  (('Be bönderna ha tålamod', 'Ask the farmers for patience'), {}, [v('unrest', 5), v('legitimacy', 3)])], weight=6, once=True, countries=['sweden', 'norway'], sharedCrown=True, yearMax=1530)
story('union-council', ('Herredag om unionen', 'A council on the union'),
 ('Svaret från kungen kom aldrig. Nu har rådet samlats, biskoparna på ena sidan och riddarna på den andra. Frågan är om riket ska ha en egen föreståndare.',
  'No answer ever came from the king. Now the council has met, bishops on one side and knights on the other. The question is whether the realm should have a steward of its own.'),
 [(('Kräv en egen riksföreståndare', 'Demand our own steward'), cost(administration=40), [v('autonomy', -5), v('prestige', 5), flag('union-doubt')]),
  (('Förnya eden till kungen', 'Renew the oath to the king'), {}, [v('legitimacy', 8), loyal('clergy', 6), loyal('nobility', -5)])], weight=25, once=True, countries=['sweden', 'norway'], sharedCrown=True, flags=['union-grievance'], flagAge={'flag': 'union-grievance', 'days': 500})
story('union-letter', ('Ett brev utan sigill', 'A letter without a seal'),
 ('Brevet kom med en fiskare. Flera slott öppnar portarna om riket säger upp unionen, står det, men bara om det sker innan snön smälter.',
  'The letter came with a fisherman. Several castles will open their gates if the realm renounces the union, it says, but only if it happens before the snow melts.'),
 [(('Säg upp unionen', 'Renounce the union'), {}, [OWN, loyal('nobility', 10), v('stability', -1)]),
  (('Bränn brevet och vänta', 'Burn the letter and wait'), {}, [power('diplomacy', 40)]),
  (('Skicka brevet till kungen', 'Send the letter to the king'), {}, [UNION, v('legitimacy', 10), loyal('nobility', -12)])], weight=25, once=True, countries=['sweden', 'norway'], sharedCrown=True, flags=['union-doubt'], flagAge={'flag': 'union-doubt', 'days': 365})

# Bysans och osmanerna ----------------------------------------------------
story('gunfounder', ('Kanongjutaren', 'The gunfounder'),
 ('En gjutare från Ungern står i porten med ritningar till en kanon som är längre än en båt. Han säljer till den som betalar.',
  'A founder from Hungary stands at the gate with drawings for a gun longer than a boat. He sells to whoever pays.'),
 [(('Betala vad han begär', 'Pay what he asks'), cost(months=5.0), [m('combat', 0.08, 8), v('prestige', 5), flag('great-gun')]),
  (('Skicka honom vidare', 'Send him on his way'), {}, [loyal('clergy', 4)])], weight=6, once=True, countries=['byzantium', 'ottomans'], yearMin=1448, yearMax=1470)
story('gun-road', ('Sextio oxar', 'Sixty oxen'),
 ('Kanonen är gjuten men väger mer än broarna tål. Sextio oxar väntar, och ingenjörerna ber om arbetsfolk till vägarna.',
  'The gun is cast but weighs more than the bridges can bear. Sixty oxen are waiting, and the engineers ask for labourers for the roads.'),
 [(('Bygg vägarna', 'Build the roads'), cost(months=3.0), [m('movement', 0.1, 10), m('supply', 0.1, 10)]),
  (('Låt den stå på muren', 'Leave it on the wall'), {}, [v('prestige', 3)])], weight=25, once=True, countries=['byzantium', 'ottomans'], flags=['great-gun'], flagAge={'flag': 'great-gun', 'days': 300})

# England -----------------------------------------------------------------
story('two-roses', ('Två hertigar', 'Two dukes'),
 ('Två släkter räknar sina anor vid samma bord. Ingen har dragit svärd ännu, men tjänarna har börjat bära färger.',
  'Two families count their ancestors at the same table. No one has drawn a sword yet, but the servants have begun to wear colours.'),
 [(('Ge dem var sin plats i rådet', 'Give each a seat in the council'), cost(diplomacy=40), [v('stability', 1), loyal('nobility', 5)]),
  (('Skicka hem den ena', 'Send one of them home'), {}, [loyal('nobility', -12), power('military', 30), flag('rival-houses')]),
  (('Låtsas som ingenting', 'Pretend nothing is wrong'), {}, [flag('rival-houses')])], weight=6, once=True, countries=['england'], yearMin=1447, yearMax=1500)
story('roses-armed', ('Färgerna rider', 'The colours ride out'),
 ('Den hemskickade hertigen har kommit tillbaka med tusen man. De säger att de bara vill tala.',
  'The duke who was sent home has returned with a thousand men. They say they only want to talk.'),
 [(('Tala med honom', 'Talk to him'), {}, [v('legitimacy', -12), loyal('nobility', 14)]),
  (('Möt honom på vägen', 'Meet him on the road'), cost(military=60), [v('legitimacy', 8), v('stability', -1), v('unrest', 8)])], weight=25, once=True, countries=['england'], flags=['rival-houses'], flagAge={'flag': 'rival-houses', 'days': 700})

# Gruvan ------------------------------------------------------------------
story('new-vein', ('En åder i berget', 'A vein in the mountain'),
 ('Getterna i {place} har kommit hem med röda hovar. En smed följde spåren och hittade malm. Han vill ha en egen hytta som lön.',
  'The goats of {place} came home with red hooves. A smith followed the tracks and found ore. He wants a furnace of his own as his reward.'),
 [(('Öppna gruvan för kronan', 'Open the mine for the crown'), cost(months=2.5), [m('production', 0.06, 8), flag('new-mine')]),
  (('Låt smederna dela på den', 'Let the smiths share it'), {}, [loyal('guilds', 12), flag('new-mine')]),
  (('Låt berget vara', 'Leave the mountain alone'), {}, [v('unrest', -2)])], weight=3, once=True, good='iron')
story('mine-water', ('Vattnet stiger', 'The water rises'),
 ('Tjugo famnar ner står schaktet fullt med vatten. En mästare från trakten har ritat ett hjul som kan lyfta det, om någon betalar för ekarna.',
  'Twenty fathoms down the shaft is full of water. A local master has drawn a wheel that can lift it, if someone pays for the oaks.'),
 [(('Bygg hjulet', 'Build the wheel'), cost(months=3.5), [m('production', 0.1, 15), flag('mine-wheel')]),
  (('Låt gruvfolket ösa', 'Let the miners bail'), {}, [v('unrest', 5), loyal('rural', -5)])], weight=25, once=True, flags=['new-mine'], flagAge={'flag': 'new-mine', 'days': 600})
story('mine-town', ('Staden vid gruvan', 'The town by the mine'),
 ('Där det för tio år sedan fanns en stig finns nu ett torg, två krogar och en präst som klagar på bägge. Borgarna ber om stadsrätt.',
  'Where there was a path ten years ago there is now a square, two inns and a priest who complains about both. The townsfolk ask for a charter.'),
 [(('Ge dem stadsrätt', 'Grant the charter'), {}, [loyal('burghers', 14), m('trade', 0.08, 15), v('autonomy', 4)]),
  (('Behåll orten under kronan', 'Keep the place under the crown'), {}, [m('tax', 0.05, 10), loyal('burghers', -8)])], weight=25, once=True, flags=['mine-wheel'], flagAge={'flag': 'mine-wheel', 'days': 1200})

# Pesten ------------------------------------------------------------------
story('silent-ship', ('Skeppet som inte svarade', 'The ship that did not answer'),
 ('Ett skepp driver utanför {place}. Ingen svarar på rop, och hamnfogden vill veta om han ska ro ut.',
  'A ship is drifting off {place}. No one answers when hailed, and the harbour master asks if he should row out.'),
 [(('Håll skeppet borta i fyrtio dagar', 'Keep the ship away for forty days'), cost(administration=25), [m('trade', -0.05, 1), power('administration', 10)]),
  (('Bärga lasten', 'Salvage the cargo'), {}, [loyal('burghers', 8), m('trade', 0.06, 1), flag('plague-ashore')])], weight=2, once=False, cool=14600, coastal=True)
story('plague-year', ('Sjukdomen i hamnen', 'The sickness in the harbour'),
 ('De som bar iland lasten blev sjuka först. Nu är tre gator avspärrade, och klockringaren har bett att få sluta.',
  'Those who carried the cargo ashore fell ill first. Now three streets are closed off, and the bell-ringer has asked to stop.'),
 [(('Betala läkare och bröd', 'Pay for doctors and bread'), cost(months=3.0), [v('unrest', 2), loyal('burghers', 8), flag('plague-past')]),
  (('Stäng portarna', 'Close the gates'), {}, [m('production', -0.08, 2), v('unrest', 6), flag('plague-past')])], weight=25, once=True, flags=['plague-ashore'], flagAge={'flag': 'plague-ashore', 'days': 60})
story('after-plague', ('Tomma gårdar', 'Empty farms'),
 ('Sjukdomen har gett sig av. Åkrarna växer igen, och de som är kvar begär dubbla löner.',
  'The sickness has moved on. The fields are growing over, and those who remain ask for double wages.'),
 [(('Låt dem få sina löner', 'Let them have their wages'), {}, [loyal('rural', 14), m('tax', -0.03, 3)]),
  (('Bjud in nybyggare', 'Invite settlers'), cost(months=2.0), [m('development', 0.1, 6)]),
  (('Sätt tak för lönerna', 'Cap the wages'), {}, [loyal('nobility', 8), v('unrest', 7)])], weight=25, once=True, flags=['plague-past'], flagAge={'flag': 'plague-past', 'days': 500})

# Kometen -----------------------------------------------------------------
story('long-star', ('Stjärnan med svans', 'The star with a tail'),
 ('I fyra nätter har den stått över taken. Hovets stjärntydare har två förklaringar och vill veta vilken som önskas.',
  'For four nights it has stood above the roofs. The court astrologer has two explanations and would like to know which one is wanted.'),
 [(('Den betyder seger', 'It means victory'), {}, [m('combat', 0.03, 2), v('prestige', 3)]),
  (('Den betyder fred', 'It means peace'), {}, [v('unrest', -4), v('legitimacy', 3)]),
  (('Skriv ner var den står', 'Write down where it stands'), cost(administration=20), [m('research', 0.06, 5)])], weight=2, once=True, yearMin=1456, yearMax=1457)

FLAGS = {'succession': ('Tronen har fått en ny härskare', 'The throne has a new ruler'), 'minor': ('Ett barn har ärvt tronen', 'A child has inherited the throne'), 'contested': ('Tronen saknade arvinge', 'The throne had no heir'), 'election': ('En ny ledare är vald', 'A new leader has been chosen'), 'crown': ('Unionen har en ny kung', 'The union has a new king'), 'crown-lost': ('Ett rike har lämnat unionen', 'A realm has left the union'), 'union-grievance': ('Klagomålen mot unionen är nedskrivna', 'The grievances against the union are on record'), 'union-doubt': ('Riket tvekar om unionen', 'The realm doubts the union'),
 'great-gun': ('Den stora kanonen är gjuten', 'The great gun is cast'), 'rival-houses': ('Två släkter mäter sina krafter', 'Two houses measure their strength'), 'new-mine': ('En ny gruva är öppnad', 'A new mine is open'),
 'mine-wheel': ('Vattenhjulet går vid gruvan', 'The water wheel turns at the mine'), 'plague-ashore': ('Lasten är bärgad', 'The cargo is ashore'), 'plague-past': ('Sjukdomen har varit här', 'The sickness has been here')}
path = root / 'data/events.json'; data = json.loads(path.read_text()); ids = {e[0] for e in E}
data['events'] = [e for e in data['events'] if e['id'] not in ids]; data['flags'] += [f for f in FLAGS if f not in data['flags']]
text = {'sv': {}, 'en': {}}
def put(key, pair): text['sv'][key], text['en'][key] = pair
for f, pair in FLAGS.items(): put('eventFlag_' + f.replace('-', '_'), pair)
for id, title, body, options, weight, once, cool, cond in E:
    key = 'event_' + id.replace('-', '_'); put(key + '_title', title); put(key + '_body', body)
    c = {'yearMin': cond.pop('yearMin', 1444), 'yearMax': cond.pop('yearMax', 1836), 'war': 'any', 'flags': cond.pop('flags', []), 'absentFlags': [], **cond}; opts = []
    for letter, (label, price, effects) in zip('abc', options):
        put(f'{key}_{letter}', label); opts.append({'id': letter, 'titleKey': f'{key}_{letter}', 'cost': {'coins': 0, **({'months': price['months']} if 'months' in price else {}), 'power': {k: price.get(k, 0) for k in ('administration', 'diplomacy', 'military')}}, 'effects': effects})
    data['events'].append({'id': id, 'titleKey': key + '_title', 'bodyKey': key + '_body', 'kind': 'generic', 'source': [], 'weight': weight, 'once': once, 'cooldownDays': cool, 'conditions': c, 'options': opts})
path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
for lang in text:
    p = root / f'data/locales/{lang}.json'; words = json.loads(p.read_text()); words.update(text[lang]); p.write_text(json.dumps(words, ensure_ascii=False, indent=2) + '\n')
print(len(E), 'berättelser,', len(data['events']), 'händelser')
