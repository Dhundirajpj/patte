// Original clue anchors: country / capital / currency and geographical setting.
// Keep stable order; the expansion ledger relies on permanent question IDs.
export const geography = [
{category:9,roles:['country','capital city','currency'],theme:'world geography',rows:`
France|Paris|Euro|Hexagonal mainland between the Atlantic and the Mediterranean|000
Germany|Berlin|Euro|The Rhine and Elbe cross this central European federation|000
Italy|Rome|Euro|A boot-shaped peninsula reaches toward Sicily|000
Spain|Madrid|Euro|Iberian country on both the Atlantic and Mediterranean|000
Portugal|Lisbon|Euro|Western edge of Iberia; the Tagus reaches the Atlantic here|000
Belgium|Brussels|Euro|Low Countries nation with Dutch, French and German official languages|011
Netherlands|Amsterdam|Euro|Polders reclaim land from the North Sea|000
Austria|Vienna|Euro|Landlocked Alpine state on the Danube|010
Switzerland|Bern|Swiss franc|Confederation spanning the Alps with several national languages|011
Ireland|Dublin|Euro|Island nation west of Great Britain|000
United Kingdom|London|Pound sterling|Island kingdom whose parliament meets beside the Thames|000
Norway|Oslo|Norwegian krone|Long fjord-cut coast on the western Scandinavian peninsula|011
Sweden|Stockholm|Swedish krona|Scandinavian nation stretching from the Baltic toward the Arctic|011
Finland|Helsinki|Euro|Forest-and-lake country between Sweden and Russia|011
Denmark|Copenhagen|Danish krone|Jutland peninsula and islands guarding Baltic passages|011
Iceland|Reykjavik|Icelandic krona|Volcanic island straddling the Mid-Atlantic Ridge|122
Poland|Warsaw|Zloty|Central European country whose Vistula flows north to the Baltic|011
Czechia|Prague|Czech koruna|Bohemia and Moravia in landlocked central Europe|122
Slovakia|Bratislava|Euro|Carpathian nation bordering Austria and Hungary|122
Hungary|Budapest|Forint|Pannonian plain country bisected by the Danube|112
Romania|Bucharest|Romanian leu|Carpathians and the Danube delta meet within its borders|112
Bulgaria|Sofia|Euro|Balkan state with a Black Sea coastline and rose valleys|112
Greece|Athens|Euro|Aegean islands and southern Balkan mainland|000
Croatia|Zagreb|Euro|Adriatic coastline made famous by its many islands|111
Slovenia|Ljubljana|Euro|Small Alpine and Adriatic country north of Croatia|122
Serbia|Belgrade|Serbian dinar|Landlocked Balkan state where the Sava joins the Danube|112
Bosnia and Herzegovina|Sarajevo|Convertible mark|Mountainous Balkan country with a tiny Adriatic outlet|122
Montenegro|Podgorica|Euro|Adriatic country with the Bay of Kotor|222
Albania|Tirana|Lek|Balkan country opposite the heel of Italy|122
North Macedonia|Skopje|Denar|Landlocked country around the Vardar valley|222
Estonia|Tallinn|Euro|Northernmost Baltic state across the gulf from Helsinki|122
Latvia|Riga|Euro|Baltic country between Estonia and Lithuania|122
Lithuania|Vilnius|Euro|Southernmost Baltic state with a Baltic coastline|122
Ukraine|Kyiv|Hryvnia|Black Sea country with the Dnipro crossing its broad plains|112
Moldova|Chisinau|Moldovan leu|Landlocked country between Romania and Ukraine|222
Georgia|Tbilisi|Lari|Country at the eastern Black Sea foot of the Caucasus|122
Armenia|Yerevan|Dram|Landlocked South Caucasus country with Mount Ararat prominent across its border|122
Azerbaijan|Baku|Manat|Caspian shore country known for oil and the Absheron peninsula|122
Turkey|Ankara|Turkish lira|Anatolian peninsula with a small European portion beyond the Bosphorus|011
Cyprus|Nicosia|Euro|Mediterranean island south of Anatolia|122
Malta|Valletta|Euro|Small Mediterranean archipelago south of Sicily|122
Luxembourg|Luxembourg City|Euro|Landlocked grand duchy between Belgium, France and Germany|112
Japan|Tokyo|Yen|Island arc east of Korea, with Honshu its largest island|000
South Korea|Seoul|South Korean won|Southern part of the Korean peninsula|000
China|Beijing|Yuan|East Asian country with the Yangtze and Yellow River|000
Mongolia|Ulaanbaatar|Tugrik|Landlocked steppe nation between Russia and China|122
Vietnam|Hanoi|Dong|Long coastal nation along the eastern Indochinese peninsula|011
Thailand|Bangkok|Baht|Southeast Asian country whose Chao Phraya reaches the Gulf|011
Cambodia|Phnom Penh|Riel|Lower Mekong nation containing the Angkor temple complex|122
Laos|Vientiane|Kip|Landlocked Southeast Asian state along the Mekong|222
Malaysia|Kuala Lumpur|Ringgit|Federation split between a peninsula and northern Borneo|011
Singapore|Singapore|Singapore dollar|City-state at the southern tip of the Malay Peninsula|010
Indonesia|Jakarta|Rupiah|Archipelago linking the Indian and Pacific oceans|011
Philippines|Manila|Philippine peso|Archipelago east of Vietnam with Luzon and Mindanao|011
Brunei|Bandar Seri Begawan|Brunei dollar|Small sultanate on the northern coast of Borneo|222
Myanmar|Naypyidaw|Kyat|Irrawaddy valley country between India and Thailand|122
Timor-Leste|Dili|US dollar|Country occupying eastern Timor|222
Nepal|Kathmandu|Nepalese rupee|Landlocked Himalayan country between India and China|011
Bhutan|Thimphu|Ngultrum|Himalayan kingdom between India and China, east of Nepal|122
Bangladesh|Dhaka|Taka|Country formed around the Ganges-Brahmaputra delta|011
Sri Lanka|Sri Jayewardenepura Kotte|Sri Lankan rupee|Island immediately southeast of India|012
Maldives|Male|Rufiyaa|Indian Ocean nation formed from coral atolls|122
Pakistan|Islamabad|Pakistani rupee|Indus valley country west of India|001
Afghanistan|Kabul|Afghani|Landlocked country dominated by the Hindu Kush|111
Iran|Tehran|Iranian rial|Country stretching from the Caspian Sea toward the Persian Gulf|011
Iraq|Baghdad|Iraqi dinar|Tigris and Euphrates converge within this country|011
Jordan|Amman|Jordanian dinar|Levantine kingdom east of the Jordan River with Petra|111
Lebanon|Beirut|Lebanese pound|Mediterranean country with cedar trees and the Bekaa Valley|111
Syria|Damascus|Syrian pound|Levantine country with the Euphrates crossing its northeast|111
Saudi Arabia|Riyadh|Saudi riyal|Kingdom covering much of the Arabian Peninsula|011
Oman|Muscat|Omani rial|Sultanate guarding the southeastern corner of Arabia|112
Qatar|Doha|Qatari riyal|Small peninsula projecting into the Persian Gulf|111
Kuwait|Kuwait City|Kuwaiti dinar|Small state at the northwestern end of the Persian Gulf|112
Bahrain|Manama|Bahraini dinar|Island kingdom near the western Persian Gulf coast|122
United Arab Emirates|Abu Dhabi|Dirham|Federation of seven emirates on the Arabian Peninsula|112
Yemen|Sanaa|Yemeni rial|Southwestern Arabian country across from the Horn of Africa|122
Kazakhstan|Astana|Tenge|Large steppe country bordering the Caspian Sea and China|122
Uzbekistan|Tashkent|Som|Central Asian country containing Samarkand and Bukhara|122
Kyrgyzstan|Bishkek|Kyrgyz som|Mountainous Central Asian country with Issyk-Kul lake|222
Tajikistan|Dushanbe|Somoni|Central Asian country dominated by the Pamir mountains|222
Turkmenistan|Ashgabat|Turkmen manat|Karakum desert country east of the Caspian Sea|222
Australia|Canberra|Australian dollar|Continental country enclosed by the Indian and Pacific oceans|000
New Zealand|Wellington|New Zealand dollar|South Pacific country with two principal islands|011
Fiji|Suva|Fijian dollar|South Pacific archipelago east of Vanuatu|122
Papua New Guinea|Port Moresby|Kina|Country occupying the eastern half of New Guinea|122
Samoa|Apia|Tala|Polynesian country west of American Samoa|222
Tonga|Nuku'alofa|Pa'anga|Polynesian kingdom of islands south of Samoa|222
Canada|Ottawa|Canadian dollar|North American country stretching from Atlantic to Pacific to Arctic|000
United States|Washington DC|US dollar|Federal republic between Canada and Mexico|000
Mexico|Mexico City|Mexican peso|Country linking North America to the Central American isthmus|010
Guatemala|Guatemala City|Quetzal|Central American country containing Tikal|112
Belize|Belmopan|Belize dollar|Central American state on the Caribbean with a long barrier reef|222
Honduras|Tegucigalpa|Lempira|Central American country with Copan and Caribbean coastline|222
El Salvador|San Salvador|US dollar|Small Central American state with a Pacific coast and volcanoes|122
Nicaragua|Managua|Cordoba|Central American country containing a large freshwater lake with the same name|222
Costa Rica|San Jose|Colon|Central American country between Nicaragua and Panama|112
Panama|Panama City|Balboa|Isthmus containing a ship canal joining two oceans|111
Cuba|Havana|Cuban peso|Largest Caribbean island west of Hispaniola|011
Jamaica|Kingston|Jamaican dollar|Caribbean island south of Cuba with the Blue Mountains|011
Haiti|Port-au-Prince|Gourde|Western portion of Hispaniola|122
Dominican Republic|Santo Domingo|Dominican peso|Eastern portion of Hispaniola|112
Bahamas|Nassau|Bahamian dollar|Atlantic archipelago southeast of Florida|112
Barbados|Bridgetown|Barbadian dollar|Eastern Caribbean island east of Saint Vincent|122
Trinidad and Tobago|Port of Spain|Trinidad and Tobago dollar|Twin-island nation close to Venezuela|122
Brazil|Brasilia|Brazilian real|South American country with most of the Amazon basin|010
Argentina|Buenos Aires|Argentine peso|Pampas and Patagonia extend through this country|011
Chile|Santiago|Chilean peso|Very long narrow country between the Andes and Pacific|011
Uruguay|Montevideo|Uruguayan peso|Small country on the north side of the Rio de la Plata|122
Paraguay|Asuncion|Guarani|Landlocked South American country along the Paraguay River|122
Peru|Lima|Sol|Andean country containing Machu Picchu and a Pacific coast|011
Bolivia|Sucre|Boliviano|Landlocked Andean country with the Uyuni salt flats; constitutional capital|122
Ecuador|Quito|US dollar|Andean country named for the line splitting Earth's hemispheres|111
Colombia|Bogota|Colombian peso|South American country with both Caribbean and Pacific coasts|011
Venezuela|Caracas|Bolivar|Northern South American country with Angel Falls|111
Guyana|Georgetown|Guyanese dollar|English-speaking country along South America's northern Atlantic coast|122
Suriname|Paramaribo|Surinamese dollar|Dutch-speaking country on the Guiana Shield|222
Egypt|Cairo|Egyptian pound|Nile delta and pyramids meet in this northeast African state|000
Morocco|Rabat|Moroccan dirham|Northwestern African country along Atlantic and Mediterranean coasts|112
Algeria|Algiers|Algerian dinar|Large North African country stretching deep into the Sahara|111
Tunisia|Tunis|Tunisian dinar|North African country near the ruins of Carthage|112
Libya|Tripoli|Libyan dinar|Saharan country between Tunisia and Egypt|112
Sudan|Khartoum|Sudanese pound|Northeast African country at the Blue and White Nile confluence|122
Ethiopia|Addis Ababa|Birr|Horn of Africa highland country with its own ancient scripts|122
Eritrea|Asmara|Nakfa|Red Sea country north of Ethiopia|222
Djibouti|Djibouti City|Djiboutian franc|Small country beside the Bab-el-Mandeb strait|222
Somalia|Mogadishu|Somali shilling|Nation occupying much of the Horn of Africa|222
Kenya|Nairobi|Kenyan shilling|East African country around the equator with a dramatic Rift Valley|011
Uganda|Kampala|Ugandan shilling|Landlocked country north of Lake Victoria|112
Tanzania|Dodoma|Tanzanian shilling|Country containing Kilimanjaro and Zanzibar|122
Rwanda|Kigali|Rwandan franc|Small landlocked country of hills near Lake Kivu|122
Burundi|Gitega|Burundian franc|Landlocked East African country at Lake Tanganyika|222
Democratic Republic of the Congo|Kinshasa|Congolese franc|Country spanning much of the Congo basin|122
Republic of the Congo|Brazzaville|Central African CFA franc|Country directly across the Congo River from Kinshasa|222
Gabon|Libreville|Central African CFA franc|Equatorial Atlantic country with extensive rainforest|222
Cameroon|Yaounde|Central African CFA franc|Central African country stretching from Atlantic to Lake Chad|122
Nigeria|Abuja|Naira|West African country around the lower Niger and Benue rivers|011
Ghana|Accra|Cedi|West African country formerly known as the Gold Coast|112
Senegal|Dakar|West African CFA franc|West African country almost enclosing The Gambia|112
The Gambia|Banjul|Dalasi|Narrow country following a river to the Atlantic|222
Sierra Leone|Freetown|Leone|West African country named for coastal mountains|222
Liberia|Monrovia|Liberian dollar|West African republic whose capital honours a US president|122
Guinea|Conakry|Guinean franc|West African country containing headwaters of several major rivers|222
Mali|Bamako|West African CFA franc|Landlocked West African country containing Timbuktu|122
Niger|Niamey|West African CFA franc|Landlocked Sahel country northeast of Nigeria|222
Chad|N'Djamena|Central African CFA franc|Landlocked country adjoining a shrinking lake in the Sahel|222
Benin|Porto-Novo|West African CFA franc|West African country between Togo and Nigeria|222
Togo|Lome|West African CFA franc|Narrow West African country between Ghana and Benin|222
Burkina Faso|Ouagadougou|West African CFA franc|Landlocked West African country north of Ghana|222
Angola|Luanda|Kwanza|Atlantic African country south of the Congo basin|122
Zambia|Lusaka|Zambian kwacha|Landlocked southern African country bordering the Zambezi|122
Zimbabwe|Harare|Zimbabwe Gold|Southern African country containing Great Zimbabwe ruins|112
Botswana|Gaborone|Pula|Landlocked country containing much of the Kalahari and Okavango Delta|122
Namibia|Windhoek|Namibian dollar|Southwest African country with a coastal desert|122
Mozambique|Maputo|Metical|Southeast African country facing Madagascar across a channel|122
Madagascar|Antananarivo|Ariary|Large Indian Ocean island famous for endemic lemurs|122
Mauritius|Port Louis|Mauritian rupee|Indian Ocean island once home to the dodo|122
Seychelles|Victoria|Seychellois rupee|Indian Ocean archipelago northeast of Madagascar|122
Lesotho|Maseru|Loti|Mountain kingdom entirely surrounded by South Africa|222
Eswatini|Mbabane|Lilangeni|Small southern African kingdom between South Africa and Mozambique; administrative capital|222
`},
{category:6,roles:['Indian state','capital city','landmark or site'],theme:'India',rows:`
Maharashtra|Mumbai|Gateway of India|Western coastal state with the Sahyadri range and Deccan plateau|000
Gujarat|Gandhinagar|Rani ki Vav|Western state on the Arabian Sea including the Rann of Kutch|011
Rajasthan|Jaipur|Hawa Mahal|Desert state with the Aravalli range and many historic forts|000
Punjab|Chandigarh|Golden Temple|Northwestern state whose name evokes five rivers|001
Haryana|Chandigarh|Kurukshetra|North Indian state surrounding Delhi on three sides|011
Himachal Pradesh|Shimla|Kalka Shimla Railway|Western Himalayan state with high mountain valleys|111
Uttarakhand|Dehradun|Valley of Flowers|Himalayan state containing major Ganges headwaters|111
Uttar Pradesh|Lucknow|Taj Mahal|Gangetic plain state containing Agra and Varanasi|000
Madhya Pradesh|Bhopal|Sanchi Stupa|Central Indian state with Vindhya and Satpura ranges|011
Chhattisgarh|Raipur|Chitrakote Falls|Central Indian state with the Bastar region|122
Bihar|Patna|Nalanda|Eastern Gangetic state linked to ancient Magadha|011
Jharkhand|Ranchi|Hundru Falls|Eastern plateau state with large mineral deposits|122
West Bengal|Kolkata|Victoria Memorial|Eastern state extending from Himalayas to Sundarbans|000
Odisha|Bhubaneswar|Konark Sun Temple|Eastern coastal state beside the Bay of Bengal|011
Andhra Pradesh|Amaravati|Tirupati|Southeastern coastal state along Krishna and Godavari rivers|111
Telangana|Hyderabad|Charminar|Deccan state containing the Musi river metropolitan region|011
Karnataka|Bengaluru|Hampi|Southwestern state with Western Ghats and a Deccan plateau|001
Kerala|Thiruvananthapuram|Vembanad Lake|Narrow southwestern state with backwaters and spice hills|012
Tamil Nadu|Chennai|Brihadisvara Temple|Southern state along the Coromandel Coast and Kaveri delta|011
Goa|Panaji|Basilica of Bom Jesus|Small western coastal state with Portuguese heritage|011
Sikkim|Gangtok|Rumtek Monastery|Small Himalayan state near Kanchenjunga|122
Assam|Dispur|Kaziranga|Northeastern state in the Brahmaputra valley|011
Meghalaya|Shillong|Living Root Bridges|Northeastern hill state with extremely wet plateaus|122
Nagaland|Kohima|Hornbill Festival|Northeastern hill state bordering Myanmar|122
Manipur|Imphal|Loktak Lake|Northeastern state containing a central valley and floating islands|122
Mizoram|Aizawl|Phawngpui|Northeastern state of steep hills near Myanmar and Bangladesh|222
Tripura|Agartala|Ujjayanta Palace|Northeastern state surrounded on three sides by Bangladesh|222
Arunachal Pradesh|Itanagar|Tawang Monastery|Far northeastern state with eastern Himalayan mountain valleys|122
`},
{category:6,roles:['Indian city','historical or cultural site','associated region or river'],theme:'India',rows:`
Agra|Agra Fort|Yamuna|Mughal-era capital with monumental red sandstone architecture|001
Varanasi|Dashashwamedh Ghat|Ganges|Ancient pilgrimage city with riverfront steps and a long musical tradition|011
Amritsar|Jallianwala Bagh|Majha|Punjab pilgrimage city known for community kitchens and heritage|011
Madurai|Meenakshi Temple|Vaigai|Southern Tamil city organised around a landmark temple|111
Mysuru|Mysore Palace|Chamundi Hills|Former princely capital known for Dasara processions|111
Thanjavur|Thanjavur Palace|Kaveri|Chola heritage and classical arts in a fertile river delta|122
Pune|Shaniwar Wada|Mutha|Deccan city historically connected with the Peshwas|011
Ahmedabad|Sabarmati Ashram|Sabarmati|Textile city with heritage pol houses|011
Surat|Dutch Garden|Tapti|Western port city associated with diamonds and textiles|111
Lucknow|Bara Imambara|Gomti|Awadhi culture and architecture from the nawabs|111
Jodhpur|Mehrangarh Fort|Marwar|Rajasthan city with blue houses below a hill fort|112
Udaipur|Lake Palace|Pichola|Mewar city known for palaces and interconnected lakes|111
Jaisalmer|Jaisalmer Fort|Thar Desert|Golden sandstone city on historic desert caravan routes|111
Kochi|Mattancherry Palace|Malabar Coast|Historic spice port with layers of international trade|111
Kannur|St Angelo Fort|North Malabar|Kerala coastal city with strong weaving and Theyyam traditions|222
Guwahati|Kamakhya Temple|Brahmaputra|Gateway to Assam with a prominent hilltop shrine|111
Puri|Jagannath Temple|Bay of Bengal|Coastal pilgrimage city famous for a chariot festival|011
Gwalior|Gwalior Fort|Chambal|Fort city with a rich Hindustani music heritage|112
Orchha|Jahangir Mahal|Betwa|Bundela heritage town beside a river in central India|222
Srinagar|Shalimar Bagh|Dal Lake|Kashmir valley city known for houseboats and Mughal gardens|111
Leh|Leh Palace|Indus|High-altitude Himalayan town on historic trade routes|111
Dharamshala|McLeod Ganj|Dhauladhar|Himalayan town associated with Tibetan institutions|122
Ajmer|Ajmer Sharif|Ana Sagar|Rajasthan pilgrimage city near Pushkar|111
Nashik|Trimbakeshwar|Godavari|Maharashtra city associated with vineyards and Kumbh pilgrimage|111
Kolhapur|Mahalakshmi Temple|Panchganga|Western Maharashtra city known for wrestling and leather footwear|122
Kanchipuram|Kailasanathar Temple|Palar|Tamil temple city also associated with silk weaving|122
Rameswaram|Ramanathaswamy Temple|Pamban Island|Island pilgrimage town connected to mainland Tamil Nadu|222
Dwaraka|Dwarkadhish Temple|Gomti Creek|Western pilgrimage town on Gujarat's coast|122
Badami|Badami Cave Temples|Agastya Lake|Karnataka red sandstone town associated with Early Chalukyas|222
Pattadakal|Virupaksha Temple|Malaprabha|Karnataka UNESCO temple complex known for architectural experimentation|222
Aihole|Durga Temple|Bagalkot|Early temple architecture site in northern Karnataka|222
Ellora|Kailasa Temple|Aurangabad region|Rock-cut complex uniting Buddhist, Hindu and Jain monuments|122
Ajanta|Ajanta Caves|Waghora|Horseshoe-shaped ravine with Buddhist paintings|122
Sarnath|Dhamek Stupa|Deer Park|Site associated with the Buddha's first sermon|122
Bodh Gaya|Mahabodhi Temple|Niranjana|Pilgrimage site associated with the Buddha's enlightenment|122
Khajuraho|Kandariya Mahadeva Temple|Bundelkhand|Chandela temple complex known for intricate sculptures|222
Mahabalipuram|Shore Temple|Coromandel Coast|Pallava coastal heritage site of rock-cut monuments|122
`}
];
