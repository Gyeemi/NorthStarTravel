/**
 * Demonstration content. Everything here is flagged is_demo = true and can be edited or
 * removed from the admin panel (Website Settings -> Remove sample content).
 * Photo credits: see /ATTRIBUTION.md - several images need their licence verifying before launch.
 */
export interface SeedImage { file: string; name: string; alt: string; credit: string; source: string }

const WM = 'Wikimedia Commons – check the file page for the exact licence and attribution';
const UNVERIFIED = 'Licence NOT verified – replace or obtain permission before launch';

export const IMAGES: SeedImage[] = [
  { file: 'tigers-nest-taktsang', name: "Tiger's Nest (Paro Taktsang)", alt: "Paro Taktsang, the Tiger's Nest monastery, clinging to a granite cliff above a forested valley in Paro, Bhutan", credit: UNVERIFIED, source: 'https://tigersnestbhutan.com/' },
  { file: 'dochula-pass-108-chortens', name: 'Dochula Pass – 108 chortens', alt: 'White memorial chortens of the Druk Wangyal Chortens at Dochula Pass under a blue sky', credit: WM, source: "https://commons.wikimedia.org/wiki/File:Some_of_108_chortens,_Dochula_pass.jpg" },
  { file: 'punakha-dzong', name: 'Punakha Dzong', alt: 'Punakha Dzong beside the river, framed by jacaranda trees and green hills', credit: WM, source: 'https://commons.wikimedia.org/wiki/File:Punakha_Dzong,_Bhutan_02.jpg' },
  { file: 'buddha-dordenma-thimphu', name: 'Buddha Dordenma, Thimphu', alt: 'The giant golden Buddha Dordenma statue seated above Thimphu valley', credit: UNVERIFIED, source: 'https://timesofindia.indiatimes.com/travel/thimphu/buddha-dordenma-statue/ps55723969.cms' },
  { file: 'phobjikha-valley', name: 'Phobjikha Valley', alt: 'Patchwork fields and farmhouses in the glacial Phobjikha Valley below forested slopes', credit: UNVERIFIED, source: 'https://www.drukasia.com/bhutan/gangtey/' },
  { file: 'chele-la-pass', name: 'Chele La Pass', alt: 'Prayer flags and mountain ridges at Chele La Pass between Paro and Haa', credit: UNVERIFIED, source: 'https://airial.travel/attractions/bhutan/chele-la-pass-paro-0h3p6jsD' },
  { file: 'haa-valley', name: 'Haa Valley', alt: 'The Haa river winding through the Haa Valley with the town and pine forest around it', credit: UNVERIFIED, source: 'https://traveltriangle.com/blog/haa-valley/' },
  { file: 'bumthang-jakar-dzong', name: 'Jakar Dzong, Bumthang', alt: 'Jakar Dzong, the whitewashed fortress above the Chokhor valley in Bumthang, under a blue sky', credit: UNVERIFIED, source: 'https://bhutanpilgrimage.com/jakar-dzong-the-fortress-of-white-bird-in-bumthang/' },
  { file: 'trongsa-dzong', name: 'Trongsa Dzong', alt: 'Trongsa Dzong stretched along a hillside above a deep green valley', credit: WM, source: 'https://commons.wikimedia.org/wiki/File:TrongsaDzong.jpg' },
  { file: 'tashichho-dzong-thimphu', name: 'Tashichho Dzong, Thimphu', alt: 'Tashichho Dzong beside the Wang Chhu river in the Thimphu valley', credit: UNVERIFIED, source: 'https://www.castlopedia.com/castle/tashichho-dzong/14071' },
  { file: 'paro-valley-rinpung-dzong', name: 'Paro Valley & Rinpung Dzong', alt: 'Rinpung Dzong above the rice fields and houses of the Paro valley', credit: UNVERIFIED, source: 'https://www.tripoto.com/paro/places-to-visit/rinpung-dzong-paro' },
  { file: 'bhutanese-architecture', name: 'Traditional Bhutanese architecture', alt: 'A traditional Bhutanese house with carved wooden windows and painted wall motifs', credit: UNVERIFIED, source: 'https://hikinginnepal.com/blog/bhutan-village-life' },
  { file: 'prayer-flags-paro', name: 'Prayer flags above Paro', alt: 'Tall white prayer flags on poles catching the wind on a hillside above Paro with Himalayan ridges beyond', credit: 'Pexels (free to use under the Pexels licence)', source: 'https://www.pexels.com/photo/manidhar-prayer-flags-in-mountains-6904727/' },
  { file: 'paro-tshechu-festival', name: 'Paro Tshechu mask dance', alt: 'Masked dancers in bright silk costumes performing in the courtyard during the Paro Tshechu festival', credit: UNVERIFIED, source: 'https://www.wildernesstravel.com/asia/bhutan/tshechu-festivals-guide-bhutan/' },
  { file: 'jomolhari-himalaya', name: 'Jomolhari (Chomolhari) massif', alt: 'The snow-covered peak of Jomolhari rising above clouds and pine forest on the Bhutan–Tibet border', credit: UNVERIFIED, source: 'https://caingram.info/Nepalpeaks/Jomolhari.htm' },
  { file: 'mongar-dzong', name: 'Mongar Dzong', alt: 'Mongar Dzong among pine forest on a hillside in eastern Bhutan', credit: UNVERIFIED, source: 'https://littlebhutan.com/attractions/mongar/mongar-dzong-fortress' },
  { file: 'trashigang-dzong', name: 'Trashigang Dzong', alt: 'Trashigang Dzong perched on a steep spur above the valley in eastern Bhutan', credit: 'UNVERIFIED – source page carries a photographer copyright notice; obtain permission or replace', source: 'https://jonovernon-powell.com/trashigang-dzong-eastern-bhutan-28-10-19/' },
  { file: 'wangdue-phodrang-dzong', name: 'Wangdue Phodrang Dzong', alt: 'Wangdue Phodrang Dzong on its ridge above the confluence of two rivers', credit: UNVERIFIED, source: 'https://tourbhutan.travel/wangdue-phodrang-dzong/' },
];

export const DESTINATIONS = [
  { name: 'Paro', cover: 'paro-valley-rinpung-dzong', tagline: 'Gateway valley and home of the Tiger’s Nest', altitude: '≈ 2,200 m', bestTime: 'March–May and September–November for clear skies; the Paro Tshechu festival usually falls in spring.',
    intro: 'Paro is where most journeys begin: a wide, fertile valley of rice terraces, traditional farmhouses and the whitewashed Rinpung Dzong. Bhutan’s only international airport lies here, and so does the cliff-hugging Paro Taktsang – the Tiger’s Nest.',
    experiences: ['Hike to Paro Taktsang (Tiger’s Nest) through pine and rhododendron forest', 'Explore Rinpung Dzong and the covered Nyamai Zam bridge', 'Visit the National Museum in the Ta Dzong watchtower', 'Walk the ruins of Drukgyel Dzong with views toward Jomolhari', 'Stay in a farmhouse and try a traditional hot-stone bath'] },
  { name: 'Thimphu', cover: 'tashichho-dzong-thimphu', tagline: 'A capital without traffic lights', altitude: '≈ 2,320 m', bestTime: 'March–May and September–December; the Thimphu Tshechu is held in autumn.',
    intro: 'Bhutan’s capital blends monastic tradition with a quietly modern city life. The seat of government sits in Tashichho Dzong, while the Buddha Dordenma watches over the valley from the hills above.',
    experiences: ['Visit Tashichho Dzong, seat of government and the central monastic body', 'See the giant Buddha Dordenma statue at Kuensel Phodrang', 'Browse the Centenary Farmers’ Market on weekends', 'Discover Bhutanese arts at the Folk Heritage Museum and the Institute for Zorig Chusum', 'Try archery, the national sport, at Changlimithang'] },
  { name: 'Punakha', cover: 'punakha-dzong', tagline: 'The old winter capital at the river confluence', altitude: '≈ 1,300 m', bestTime: 'February–May and September–November; warm and gentle in winter.',
    intro: 'Punakha lies in a lower, warmer valley where the Pho Chhu and Mo Chhu rivers meet. Punakha Dzong, founded in 1637, is among the most beautiful fortress-monasteries in the Himalaya – especially when the jacaranda trees bloom in spring.',
    experiences: ['Cross the long suspension bridge to Punakha Dzong', 'Walk through rice fields to Chimi Lhakhang, the fertility temple', 'Hike to Khamsum Yulley Namgyal Chorten', 'Raft the gentle rapids of the Mo Chhu or Pho Chhu', 'Cross Dochula Pass and its 108 chortens on the way'] },
  { name: 'Wangdue Phodrang', cover: 'wangdue-phodrang-dzong', tagline: 'Gateway to central Bhutan', altitude: '≈ 1,200 m', bestTime: 'October–April.',
    intro: 'Wangdue Phodrang is the crossroads between west and central Bhutan, known for its slate carving, bamboo craft and the ridge-top dzong above the river confluence. The Phobjikha Valley lies within the district.',
    experiences: ['See Wangdue Phodrang Dzong, which is being rebuilt after the 2012 fire', 'Watch slate carvers and stone masons at work', 'Drive up to the Phobjikha Valley over the Pele La pass', 'Look for village life along the Sankosh and Dang Chhu rivers'] },
  { name: 'Phobjikha', cover: 'phobjikha-valley', tagline: 'A glacial valley and winter home of the black-necked crane', altitude: '≈ 3,000 m', bestTime: 'November–February to see black-necked cranes; April–May for wildflowers.',
    intro: 'Phobjikha is a broad U-shaped glacial valley, quiet and wind-brushed, where black-necked cranes spend the winter after crossing the Tibetan plateau. Gangtey Monastery overlooks the valley and the gentle nature trail across it.',
    experiences: ['Walk the Gangtey Nature Trail across the valley floor', 'Visit Gangtey Monastery', 'Spot black-necked cranes at the Crane Information Centre (in season)', 'Join the Black-necked Crane Festival in November', 'Stay in a farmhouse and eat local buckwheat dishes'] },
  { name: 'Haa', cover: 'haa-valley', tagline: 'A quiet valley beneath Chele La', altitude: '≈ 2,700 m', bestTime: 'April–October; the Haa Summer Festival is held in summer.',
    intro: 'The Haa Valley is one of Bhutan’s least-visited valleys, reached by driving over Chele La – one of the highest motorable passes in the country. Expect alpine meadows, pine forest, and a strong sense of rural tradition.',
    experiences: ['Cross Chele La pass with prayer flags and mountain views', 'Visit the Lhakhang Karpo and Lhakhang Nagpo (White and Black Temples)', 'Hike through the valley’s meadows and forest', 'Try Haa’s local dishes, including hoentay (buckwheat dumplings)'] },
  { name: 'Bumthang', cover: 'bumthang-jakar-dzong', tagline: 'The spiritual heartland', altitude: '≈ 2,600–4,000 m', bestTime: 'March–May and September–November.',
    intro: 'Bumthang is a cluster of four high valleys regarded as Bhutan’s spiritual heartland. Ancient temples, farmland, cheese and honey, and lively festivals fill the Chokhor valley around Jakar Dzong.',
    experiences: ['Visit Jakar Dzong, the “Castle of the White Bird”', 'See Jambay Lhakhang and Kurjey Lhakhang, among Bhutan’s oldest temples', 'Walk the Tang and Chokhor valleys', 'Taste local cheese, honey and apple products', 'Attend a Bumthang tshechu if your dates align'] },
  { name: 'Trongsa', cover: 'trongsa-dzong', tagline: 'The ancestral seat of the royal family', altitude: '≈ 2,200 m', bestTime: 'March–May and October–December.',
    intro: 'Trongsa Dzong, the largest dzong in Bhutan, spreads along a ridge above a deep gorge and once controlled passage between the east and west of the country. It is closely tied to the history of the Wangchuck dynasty.',
    experiences: ['Explore Trongsa Dzong’s courtyards and temples', 'Visit the Ta Dzong watchtower museum', 'Drive the dramatic road over Yotong La', 'Photograph the dzong from the viewpoint across the gorge'] },
  { name: 'Mongar', cover: 'mongar-dzong', tagline: 'Gateway to eastern Bhutan', altitude: '≈ 1,600 m', bestTime: 'October–April.',
    intro: 'Mongar sits on a hill in eastern Bhutan, reached by a long, winding road over the Thrumshing La. Its dzong was built in a more modern style, and the region is known for weaving, rural culture and warm hospitality.',
    experiences: ['Visit Mongar Dzong', 'Walk through Mongar town’s old market', 'See Drametse Lhakhang, home of the Drametse Ngacham mask dance', 'Meet weavers in the surrounding villages'] },
  { name: 'Trashigang', cover: 'trashigang-dzong', tagline: 'The jewel of the east', altitude: '≈ 1,100 m', bestTime: 'October–April; the Trashigang Tshechu is held in winter.',
    intro: 'Trashigang is the largest district in the east and a hub for the semi-nomadic Brokpa people of Merak and Sakteng. Its dzong stands on a steep spur above the Gamri river.',
    experiences: ['Visit Trashigang Dzong', 'Meet the Brokpa communities of Merak and Sakteng (by arrangement)', 'Visit local weaving and textile centres', 'Attend the Trashigang Tshechu if your dates match'] },
];

type Day = [string, string];
const days = (arr: Day[]) => arr.map(([title, description], i) => ({ day: i + 1, title, description }));

export const PACKAGES = [
  { title: 'Paro & Thimphu Cultural Highlights', dest: 'Paro', cat: 'Cultural Tours', days: 5, price: 1850, cover: 'paro-valley-rinpung-dzong', featured: true,
    summary: 'A first journey through Bhutan’s western valleys: dzongs, temples and the iconic Tiger’s Nest hike. (Sample package)',
    description: 'A compact introduction to Bhutan. You will arrive in Paro, explore its fortress and museum, hike to the Tiger’s Nest and spend time in Thimphu’s monasteries and markets. This is **sample content** – edit the itinerary, price and inclusions in the admin panel.',
    itinerary: days([['Arrive in Paro', 'Fly into Paro, meet your guide and transfer to your hotel. Evening stroll through Paro town.'], ['Rinpung Dzong & National Museum', 'Visit Rinpung Dzong, the covered Nyamai Zam bridge and the National Museum in Ta Dzong.'], ['Hike to Tiger’s Nest', 'Half-day hike to the Paro Taktsang viewpoint and monastery, with a tea stop on the way.'], ['Drive to Thimphu', 'Visit Tashichho Dzong, the Buddha Dordenma and the weekend market (if running).'], ['Departure', 'Transfer to Paro airport for your onward flight.']]),
    included: ['Accommodation (twin share) in 3–4 star hotels', 'All meals', 'Licensed English-speaking guide', 'Private vehicle and driver', 'Monument entrance fees'], excluded: ['International flights', 'Visa fees and the Sustainable Development Fee (confirm current rate)', 'Travel insurance', 'Tips and personal expenses'],
    travelInfo: 'Best months: March–May, September–November. Moderate fitness is needed for the Tiger’s Nest hike (about 5–6 hours return). Sample content – confirm all details before publishing.', gallery: ['tigers-nest-taktsang', 'tashichho-dzong-thimphu', 'buddha-dordenma-thimphu'] },
  { title: 'Western Bhutan Classic: Paro, Thimphu & Punakha', dest: 'Punakha', cat: 'Cultural Tours', days: 7, price: 2650, cover: 'punakha-dzong', featured: true,
    summary: 'Cross Dochula Pass to the warm Punakha valley and its river-side dzong. (Sample package)',
    description: 'A classic week through western Bhutan, balancing temples, valleys and easy walks. **Sample content** – replace with your own itinerary and pricing.',
    itinerary: days([['Arrive in Paro', 'Meet your guide and settle into your hotel.'], ['Paro sightseeing', 'Rinpung Dzong, National Museum and a farmhouse lunch.'], ['Tiger’s Nest hike', 'Hike to Paro Taktsang; afternoon at leisure.'], ['Paro to Thimphu', 'Drive to the capital; visit Tashichho Dzong and Memorial Chorten.'], ['Thimphu to Punakha', 'Cross Dochula Pass (108 chortens) and visit Punakha Dzong.'], ['Punakha valley', 'Walk to Chimi Lhakhang and Khamsum Yulley Namgyal Chorten.'], ['Return to Paro & depart', 'Drive back to Paro for your flight.']]),
    included: ['Accommodation (twin share)', 'All meals', 'Licensed guide', 'Private vehicle and driver', 'Monument entrance fees'], excluded: ['International flights', 'Visa and SDF (confirm current rate)', 'Travel insurance', 'Personal expenses'],
    travelInfo: 'Punakha is warm and low-lying; pack layers. Sample content.', gallery: ['dochula-pass-108-chortens', 'tigers-nest-taktsang', 'bhutanese-architecture'] },
  { title: 'Himalayan Honeymoon: Paro, Punakha & Phobjikha', dest: 'Phobjikha', cat: 'Honeymoon Packages', days: 6, price: 3400, cover: 'phobjikha-valley', featured: true,
    summary: 'Romantic valleys, private moments and hand-picked boutique stays. (Sample package)',
    description: 'A gentle-paced journey for couples with private guiding, scenic drives and time to simply be together. **Sample content** – adapt it to your own honeymoon offering.',
    itinerary: days([['Arrive in Paro', 'Welcome and transfer to a boutique hotel.'], ['Tiger’s Nest', 'Hike with your guide; a hot-stone bath in the evening.'], ['Paro to Punakha', 'Dochula Pass and Punakha Dzong.'], ['Punakha to Phobjikha', 'Cross the Pele La pass into the crane valley.'], ['Phobjikha', 'Nature-trail walk and a candlelit dinner.'], ['Return to Paro & depart', 'Transfer to the airport.']]),
    included: ['Boutique accommodation', 'All meals, including one celebration dinner', 'Private guide and vehicle', 'Entrance fees'], excluded: ['International flights', 'Visa and SDF', 'Insurance', 'Spa treatments'],
    travelInfo: 'Phobjikha is cold in winter – warm layers essential. Sample content.', gallery: ['phobjikha-valley', 'punakha-dzong', 'prayer-flags-paro'] },
  { title: 'Paro Tshechu Festival Journey', dest: 'Paro', cat: 'Festival Tours', days: 6, price: 2300, cover: 'paro-tshechu-festival', featured: false,
    summary: 'Witness masked cham dances at one of Bhutan’s most celebrated festivals. (Sample package)',
    description: 'Time your visit with the Paro Tshechu, when villagers gather in their finest clothes for sacred mask dances. Festival dates follow the Bhutanese lunar calendar and change every year – confirm before booking. **Sample content.**',
    itinerary: days([['Arrive in Paro', 'Settle in and prepare for the festival.'], ['Festival day 1', 'Join the crowds at Rinpung Dzong for mask dances.'], ['Festival day 2', 'More dances; the Thongdrel unfurling happens at dawn on the final day.'], ['Tiger’s Nest', 'Hike to the monastery while the festival winds down.'], ['Drive to Thimphu', 'Tashichho Dzong and city sights.'], ['Departure', 'Transfer to the airport.']]),
    included: ['Accommodation', 'All meals', 'Guide and vehicle', 'Festival seating assistance'], excluded: ['International flights', 'Visa and SDF', 'Insurance', 'Personal expenses'],
    travelInfo: 'Book early – hotels fill quickly at festival time. Sample content.', gallery: ['paro-tshechu-festival', 'bhutanese-architecture'] },
  { title: 'Jomolhari Base Camp Trek', dest: 'Paro', cat: 'Trekking', days: 9, price: 3100, cover: 'jomolhari-himalaya', featured: false,
    summary: 'A high-altitude trek beneath the 7,326 m Jomolhari massif. (Sample package)',
    description: 'One of Bhutan’s classic treks, climbing from the Paro valley to the meadows of Jangothang beneath Jomolhari. Good fitness and acclimatisation are essential. **Sample content** – have your trek logistics reviewed by a qualified guide before publishing.',
    itinerary: days([['Arrive in Paro', 'Gear check and briefing.'], ['Acclimatisation hike', 'Day hike near Paro.'], ['Trek begins', 'Start from Drukgyel Dzong and follow the Paro Chhu upstream.'], ['Trek day 2', 'Continue through forest and yak pastures.'], ['Jangothang', 'Arrive at base camp beneath Jomolhari.'], ['Rest day', 'Acclimatise and hike toward Jichu Drake.'], ['Trek down', 'Descend toward Soi Thangthangka.'], ['Trek ends', 'Finish and drive to Paro.'], ['Departure', 'Fly out of Paro.']]),
    included: ['Camping equipment and meals on trek', 'Guide, cook and horsemen', 'Hotel nights in Paro', 'Permits'], excluded: ['Sleeping bag (rentable)', 'International flights', 'Visa and SDF', 'Insurance incl. evacuation cover'],
    travelInfo: 'Trek at altitudes above 4,000 m. Best seasons: April–May and September–October. Sample content.', gallery: ['jomolhari-himalaya', 'chele-la-pass', 'prayer-flags-paro'] },
  { title: 'Luxury Heritage Journey: Thimphu to Bumthang', dest: 'Bumthang', cat: 'Luxury Tours', days: 10, price: null, cover: 'bumthang-jakar-dzong', featured: true,
    summary: 'A slow, private journey across the heart of Bhutan with premium lodges. (Sample package – Price on Request)',
    description: 'Cross Bhutan from west to centre with private guiding, curated lodges and time in Trongsa and Bumthang. Pricing depends on season and lodges, so this sample package is shown as **Price on Request**.',
    itinerary: days([['Arrive in Paro', 'Private meet and greet.'], ['Paro', 'Rinpung Dzong and a private Tiger’s Nest hike.'], ['Thimphu', 'Tashichho Dzong, Buddha Dordenma and artisan visits.'], ['Punakha', 'Dochula Pass and Punakha Dzong.'], ['Phobjikha', 'Gangtey Monastery and nature trail.'], ['Trongsa', 'Trongsa Dzong and Ta Dzong museum.'], ['Bumthang', 'Jakar Dzong and ancient temples.'], ['Bumthang valleys', 'Tang valley walk; local cheese and honey.'], ['Return west', 'Domestic or road return per season.'], ['Departure', 'Fly out of Paro.']]),
    included: ['Premium lodges', 'All meals', 'Private guide and vehicle', 'Entrance fees', 'Airport transfers'], excluded: ['International flights', 'Visa and SDF', 'Insurance', 'Personal expenses'],
    travelInfo: 'Long drives on mountain roads; allow time. Sample content.', gallery: ['trongsa-dzong', 'bumthang-jakar-dzong', 'phobjikha-valley'] },
];

export const OFFERS = [
  { title: 'Spring Early-Booking Saver (Sample offer)', discount: 'Save 10%', pkg: 'Western Bhutan Classic: Paro, Thimphu & Punakha', image: 'punakha-dzong', fromDays: -2, toDays: 120, description: 'Sample promotion: book a spring departure early and save. Replace this text, the discount and the dates in the admin panel.' },
  { title: 'Honeymoon Celebration Dinner (Sample offer)', discount: 'Complimentary dinner', pkg: 'Himalayan Honeymoon: Paro, Punakha & Phobjikha', image: 'phobjikha-valley', fromDays: -2, toDays: 180, description: 'Sample promotion: a complimentary celebration dinner for couples booking the honeymoon package.' },
  { title: 'Festival Season Early Access (Sample offer)', discount: 'Priority hotel booking', pkg: 'Paro Tshechu Festival Journey', image: 'paro-tshechu-festival', fromDays: -2, toDays: 90, description: 'Sample promotion: secure festival-season hotels early with priority allocation.' },
];

export const NEWS = [
  { title: 'Welcome to the new North Star Travel website', cover: 'tigers-nest-taktsang', daysAgo: 3, excerpt: 'A short introduction to what you will find here. (Sample article)',
    md: 'Welcome! This is **sample content** that demonstrates how news works on the site.\n\n## What you can do here\n\n- Browse destinations and tour packages\n- Read travel updates and announcements\n- Send us an enquiry for a tailor-made journey\n\nStaff can replace or delete this article from the admin panel at any time.' },
  { title: 'Black-necked cranes in Phobjikha: when to visit', cover: 'phobjikha-valley', daysAgo: 12, excerpt: 'Each winter, black-necked cranes arrive in Phobjikha from the Tibetan plateau. (Sample article)',
    md: 'Black-necked cranes spend the winter in the Phobjikha Valley, arriving around late October and leaving again in the early spring. Many visitors time their journeys around the **Black-necked Crane Festival**, held at Gangtey Monastery in November.\n\n## Tips\n\n- Winters are cold; pack warm layers.\n- Binoculars help – cranes are shy.\n- Check the festival date before booking.\n\n*Sample content – edit before publishing.*' },
  { title: 'Planning your trip around a Bhutanese festival', cover: 'paro-tshechu-festival', daysAgo: 25, excerpt: 'Tshechus follow the lunar calendar, so dates move every year. (Sample article)',
    md: 'Tshechus are annual religious festivals with masked dances (*cham*) that take place across Bhutan.\n\n## Good to know\n\n1. Dates follow the Bhutanese lunar calendar and change each year.\n2. Hotels near the festival fill quickly.\n3. Dress respectfully and follow your guide’s advice about photography.\n\n*Sample content – confirm dates with the official calendar.*' },
  { title: 'Packing for Bhutan’s changing seasons', cover: 'dochula-pass-108-chortens', daysAgo: 40, excerpt: 'Layers, sun protection and sturdy shoes: a short packing guide. (Sample article)',
    md: 'Bhutan’s valleys range from subtropical to alpine, so layers matter.\n\n## Essentials\n\n- Walking shoes with good grip\n- Warm layer and rain jacket\n- Sun hat and sunscreen\n- Modest clothing for dzongs and temples\n\n*Sample content – edit to suit your own advice.*' },
];

export const GALLERY: { file: string; cat: string; title: string }[] = [
  { file: 'tigers-nest-taktsang', cat: 'Monasteries', title: 'Paro Taktsang – the Tiger’s Nest' },
  { file: 'dochula-pass-108-chortens', cat: 'Landscapes', title: 'Dochula Pass and the 108 chortens' },
  { file: 'punakha-dzong', cat: 'Monasteries', title: 'Punakha Dzong' },
  { file: 'phobjikha-valley', cat: 'Landscapes', title: 'Phobjikha Valley' },
  { file: 'paro-tshechu-festival', cat: 'Festivals', title: 'Mask dance at the Paro Tshechu' },
  { file: 'bhutanese-architecture', cat: 'Culture', title: 'Traditional Bhutanese architecture' },
  { file: 'prayer-flags-paro', cat: 'Culture', title: 'Prayer flags above Paro' },
  { file: 'jomolhari-himalaya', cat: 'Adventures', title: 'Jomolhari from the trail' },
  { file: 'trongsa-dzong', cat: 'Monasteries', title: 'Trongsa Dzong' },
  { file: 'chele-la-pass', cat: 'Adventures', title: 'Chele La Pass' },
  { file: 'paro-valley-rinpung-dzong', cat: 'Tour Experiences', title: 'Paro valley at harvest time' },
  { file: 'buddha-dordenma-thimphu', cat: 'Monasteries', title: 'Buddha Dordenma, Thimphu' },
];

export const VIDEO_PLACEHOLDERS = [
  { poster: 'paro-valley-rinpung-dzong', cat: 'Landscapes', title: 'Paro valley from above (video placeholder)' },
  { poster: 'paro-tshechu-festival', cat: 'Festivals', title: 'Festival highlights (video placeholder)' },
  { poster: 'phobjikha-valley', cat: 'Tour Experiences', title: 'A day in Phobjikha (video placeholder)' },
];

export const TEAM = [
  { name: 'Team member name', role: 'Founder / Director (placeholder)' },
  { name: 'Team member name', role: 'Senior Tour Consultant (placeholder)' },
  { name: 'Team member name', role: 'Lead Guide (placeholder)' },
];
