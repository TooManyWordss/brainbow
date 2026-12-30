'use strict';
/* Odd One Out — all but one belong to the same group in nature. Find the one that doesn't. Words only, no pictures: a picture gives the answer away. */
(function(){
  /* g: the group (it finishes “Most of these are …”), m: members, at least 9, t: outsiders that look like they belong, and why they don't */
  const SETS=[
    {g:'mammals',m:['Dog','Cow','Elephant','Monkey','Bear','Rabbit','Whale','Bat','Dolphin'],
      t:[['Shark','A shark is a fish, not a mammal'],['Penguin','A penguin is a bird'],['Crocodile','A crocodile is a reptile'],['Frog','A frog is an amphibian']]},
    {g:'birds',m:['Eagle','Owl','Penguin','Parrot','Duck','Flamingo','Rooster','Peacock','Swan'],
      t:[['Bat','A bat flies, but it’s a mammal'],['Butterfly','A butterfly is an insect'],['Bee','A bee is an insect']]},
    {g:'fish',m:['Salmon','Clownfish','Shark','Pufferfish','Trout','Tuna','Goldfish','Cod','Seahorse'],
      t:[['Dolphin','A dolphin breathes air — it’s a mammal'],['Whale','A whale is a mammal'],['Seal','A seal is a mammal'],['Octopus','An octopus is a mollusc, not a fish']]},
    {g:'insects',m:['Bee','Ant','Butterfly','Ladybird','Cricket','Beetle','Fly','Mosquito','Grasshopper','Wasp'],
      t:[['Spider','A spider has 8 legs — it’s an arachnid'],['Scorpion','A scorpion is an arachnid'],['Snail','A snail is a mollusc'],['Earthworm','An earthworm has no legs or exoskeleton']]},
    {g:'reptiles',m:['Snake','Lizard','Turtle','Crocodile','Gecko','Iguana','Tortoise','Chameleon','Alligator','Komodo dragon'],
      t:[['Frog','A frog is an amphibian with moist skin'],['Seal','A seal is a warm-blooded mammal'],['Eel','An eel is a fish, not a reptile'],['Worm','A worm has no backbone']]},
    {g:'fruits',m:['Apple','Banana','Grapes','Strawberry','Orange','Pineapple','Tomato','Avocado','Mango'],
      t:[['Carrot','A carrot is an underground root'],['Potato','A potato is a tuber (a swollen stem)'],['Onion','An onion is a bulb'],['Lettuce','Lettuce is a leaf, not a fruit']]},
    {g:'trees',m:['Pine','Oak','Fir','Maple','Birch','Cedar','Cherry tree','Willow','Elm'],
      t:[['Cactus','A cactus is a succulent, not a tree'],['Sunflower','A sunflower is a flowering herb'],['Mushroom','A mushroom is a fungus, not a plant'],['Bamboo','Bamboo is actually a giant grass']]},
    {g:'types of weather',m:['Rain','Snow','Lightning','Fog','Tornado','Rainbow','Wind','Hail','Sleet'],
      t:[['Volcano','A volcano is a landform, not weather'],['Ocean wave','A wave is moving seawater, not weather'],['Rock','A rock is part of the earth, not weather'],['Comet','A comet travels through outer space']]},
    {g:'flowers',m:['Rose','Tulip','Sunflower','Hibiscus','Cherry blossom','Lotus','Daisy','Hyacinth','Daffodil','Orchid'],
      t:[['Fern','A fern reproduces with spores and never flowers'],['Mushroom','A mushroom is a fungus, not a flowering plant'],['Pine cone','Pine trees make cones instead of flowers']]},
    {g:'ocean invertebrates',m:['Octopus','Squid','Jellyfish','Crab','Lobster','Shrimp','Oyster','Coral','Sea urchin','Starfish'],
      t:[['Shark','A shark is a fish with an internal skeleton'],['Whale','A whale is a mammal with a backbone'],['Sea turtle','A sea turtle is a reptile with a spine'],['Clownfish','A clownfish is a bony fish']]},
    {g:'wild cats',m:['Lion','Tiger','Leopard','Cheetah','Panther','Jaguar','Cougar','Lynx','Ocelot'],
      t:[['Wolf','A wolf belongs to the dog family, not cats'],['Fox','A fox is a canine, not a cat'],['Bear','A bear belongs to its own ursid family'],['Raccoon','A raccoon is not a cat']]},
    {g:'egg-laying animals',m:['Chicken','Duck','Turtle','Lizard','Penguin','Snake','Crocodile','Eagle','Platypus','Salmon'],
      t:[['Whale','Whales are mammals that give birth to live calves'],['Bat','Bats are mammals that give live birth'],['Dolphin','Dolphins are mammals that give live birth'],['Kangaroo','Kangaroos give birth to tiny live joeys']]},
    {g:'nocturnal animals',m:['Owl','Bat','Raccoon','Hedgehog','Badger','Red fox','Luna moth','Firefly','Aardvark'],
      t:[['Eagle','Eagles rely on sharp daylight vision to hunt'],['Honeybee','Honeybees forage for nectar in sunlight'],['Squirrel','Tree squirrels are active during the day'],['Flamingo','Flamingos wade and feed by day']]},
    {g:'cold-climate animals',m:['Polar bear','Penguin','Seal','Walrus','Reindeer','Arctic fox','Snowy owl','Musk ox','Arctic hare'],
      t:[['Camel','Camels are adapted to hot, dry deserts'],['Giraffe','Giraffes live on warm African savannas'],['Flamingo','Flamingos prefer warm coastal wetlands'],['Iguana','Iguanas need warm tropical sun']]},
    {g:'landforms',m:['Mountain','Volcano','Island','Desert','Hill','Valley','Glacier','Canyon','Plateau'],
      t:[['Tornado','A tornado is spinning air, not land'],['Rainbow','A rainbow is sunlight bent by raindrops'],['Comet','A comet is an icy body in space'],['Lightning','Lightning is an electrical discharge in the sky']]},
    {g:'space objects',m:['Sun','Moon','Comet','Saturn','Earth','Star','Galaxy','Meteor','Asteroid'],
      t:[['Cloud','Clouds float inside Earth’s atmosphere'],['Rainbow','Rainbows only form in Earth’s rainy air'],['Volcano','A volcano is part of Earth’s rocky crust'],['Satellite','A satellite is a human-made machine']]},
    {g:'pollinators',m:['Honeybee','Butterfly','Hoverfly','Bumblebee','Moth','Flower beetle','Mason bee','Hummingbird','Fruit bat'],
      t:[['Spider','Spiders spin webs to catch prey, not gather pollen'],['Earthworm','Earthworms aerate soil underground'],['Snail','Snails graze on leaves rather than pollinating flowers'],['Shark','Sharks live in the ocean, far from blossoms']]},
    {g:'herbivores',m:['Cow','Elephant','Giraffe','Rabbit','Deer','Koala','Panda','Horse','Zebra'],
      t:[['Lion','A lion is a meat-eating carnivore'],['Shark','A shark hunts other sea animals'],['Eagle','An eagle is a meat-eating bird of prey'],['Wolf','A wolf hunts prey for meat']]},
    {g:'carnivores',m:['Lion','Tiger','Wolf','Shark','Eagle','Crocodile','Owl','Cheetah','Orca'],
      t:[['Cow','A cow grazes on grass and plants'],['Giraffe','A giraffe eats high tree leaves'],['Koala','A koala feeds on eucalyptus leaves'],['Rabbit','A rabbit eats grass, clover and vegetables']]},
    {g:'farm animals',m:['Cow','Pig','Sheep','Chicken','Goat','Duck','Horse','Turkey','Donkey'],
      t:[['Lion','Lions are wild savanna predators, not farm animals'],['Shark','Sharks live wild in the open sea'],['Bald eagle','Eagles are wild birds of prey'],['Giraffe','Giraffes roam wild grasslands']]},
    {g:'animals with shells',m:['Turtle','Snail','Crab','Oyster','Clam','Lobster','Tortoise','Mussel','Scallop'],
      t:[['Frog','A frog has smooth, moist skin with no shell'],['Octopus','An octopus has a completely soft body'],['Jellyfish','A jellyfish has a soft, translucent bell'],['Snake','A snake is covered in scales, not a shell']]},
    {g:'seeds and grains',m:['Rice','Wheat','Corn','Oats','Sunflower seed','Pumpkin seed','Barley','Rye','Millet'],
      t:[['Potato','A potato is a swollen underground stem'],['Carrot','A carrot is a taproot'],['Apple','An apple is a fleshy orchard fruit'],['Mushroom','A mushroom is a fungus that makes spores']]},
    {g:'desert dwellers',m:['Camel','Scorpion','Jerboa','Rattlesnake','Desert lizard','Fennec fox','Roadrunner','Meerkat','Gila monster'],
      t:[['Penguin','Penguins live in cold coastal waters'],['Dolphin','Dolphins need the open ocean'],['Tree frog','Frogs need damp habitats to keep their skin moist'],['Polar bear','Polar bears hunt on Arctic sea ice']]},
    {g:'woodland animals',m:['Fox','Deer','Owl','Brown bear','Squirrel','Hedgehog','Badger','Woodland rabbit','Woodpecker'],
      t:[['Whale','Whales live in the deep ocean'],['Camel','Camels live in arid deserts'],['Penguin','Penguins live near icy southern seas'],['Coral','Coral grows on warm ocean reefs']]},
    {g:'freshwater creatures',m:['Frog','Mallard duck','Beaver','Swan','River otter','Dragonfly','River trout','Newt','Pike'],
      t:[['Shark','Most sharks live in salty oceans'],['Octopus','Octopuses are strictly saltwater marine animals'],['Sea coral','Coral only builds reefs in salty seas'],['Blue whale','Blue whales live in the open ocean']]},
    {g:'hoofed mammals',m:['Horse','Cow','Goat','Sheep','Deer','Giraffe','Zebra','Rhino','Pig'],
      t:[['Elephant','Elephants have padded feet with toenails, not hooves'],['Lion','Lions walk on padded paws with claws'],['Bear','Bears have five-toed paws with long claws'],['Kangaroo','Kangaroos have long clawed hind feet']]},
    {g:'flying animals',m:['Eagle','Bat','Butterfly','Bee','Owl','Parrot','Flamingo','Duck','Dragonfly'],
      t:[['Penguin','A penguin is a bird, but its wings are flippers for swimming'],['Spider','Spiders crawl and spin silk rather than fly with wings'],['Frog','Frogs leap and swim without powered flight'],['Turtle','Turtles walk or swim and cannot fly']]},
    {g:'amphibians',m:['Frog','Toad','Newt','Salamander','Axolotl','Bullfrog','Tree frog','Cane toad','Caecilian'],
      t:[['Gecko','A gecko is a reptile with dry, scaly skin'],['Chameleon','A chameleon is a reptile'],['Mudskipper','A mudskipper is a fish that can walk on land'],['Slow worm','A slow worm is a legless lizard, so a reptile']]},
    {g:'arachnids',m:['Spider','Scorpion','Tick','Mite','Tarantula','Harvestman','Black widow','Wolf spider','Money spider'],
      t:[['Ant','An ant has six legs, so it is an insect'],['Centipede','A centipede has far more than eight legs'],['Crab','A crab is a crustacean'],['Woodlouse','A woodlouse is a crustacean that lives on land']]},
    {g:'crustaceans',m:['Crab','Lobster','Shrimp','Prawn','Krill','Barnacle','Crayfish','Woodlouse','Hermit crab'],
      t:[['Oyster','An oyster is a mollusc'],['Starfish','A starfish is related to sea urchins'],['Horseshoe crab','A horseshoe crab is closer to spiders than to crabs'],['Squid','A squid is a mollusc']]},
    {g:'molluscs',m:['Snail','Slug','Octopus','Squid','Oyster','Clam','Mussel','Scallop','Cuttlefish'],
      t:[['Jellyfish','A jellyfish is related to corals'],['Barnacle','A barnacle is a crustacean, despite its shell'],['Starfish','A starfish is related to sea urchins'],['Leech','A leech is a worm']]},
    {g:'marsupials',m:['Kangaroo','Koala','Wombat','Wallaby','Opossum','Tasmanian devil','Quokka','Bandicoot','Sugar glider','Numbat'],
      t:[['Platypus','A platypus lays eggs and has no pouch'],['Flying squirrel','A flying squirrel is a rodent'],['Meerkat','A meerkat belongs to the mongoose family'],['Sloth','A sloth has no pouch and lives in the Americas']]},
    {g:'rodents',m:['Mouse','Rat','Squirrel','Beaver','Hamster','Guinea pig','Porcupine','Chipmunk','Capybara','Gerbil'],
      t:[['Rabbit','Rabbits and hares have a group of their own'],['Hedgehog','A hedgehog is closer to shrews and moles'],['Shrew','A shrew looks like a mouse but is not a rodent'],['Mole','A mole is not a rodent: it is closer to shrews']]},
    {g:'members of the dog family',m:['Wolf','Red fox','Jackal','Coyote','Dingo','Fennec fox','Arctic fox','Maned wolf','African wild dog'],
      t:[['Hyena','A hyena is closer to cats than to dogs'],['Raccoon','Raccoons have a family of their own'],['Badger','A badger belongs to the weasel family'],['Meerkat','A meerkat belongs to the mongoose family']]},
    {g:'birds of prey',m:['Eagle','Hawk','Falcon','Osprey','Red kite','Buzzard','Owl','Kestrel','Harrier','Vulture'],
      t:[['Raven','A raven belongs to the crow family'],['Albatross','An albatross is a seabird'],['Heron','A heron is a wading bird'],['Cuckoo','A cuckoo looks like a hawk but is not a bird of prey']]},
    {g:'birds that cannot fly',m:['Ostrich','Emu','Penguin','Kiwi','Cassowary','Rhea','Kakapo','Dodo','Great auk'],
      t:[['Peacock','A peacock can fly up into trees'],['Wild turkey','A wild turkey can fly short distances'],['Puffin','A puffin flies and swims'],['Swan','A swan is one of the heaviest birds that can fly']]},
    {g:'primates',m:['Gorilla','Chimpanzee','Orangutan','Baboon','Lemur','Gibbon','Human','Macaque','Marmoset','Bonobo'],
      t:[['Sloth','A sloth is closer to anteaters'],['Raccoon','A raccoon has clever hands but is not a primate'],['Koala','A koala is a marsupial'],['Red panda','A red panda has a family of its own']]},
    {g:'whales, dolphins and porpoises',m:['Blue whale','Humpback','Orca','Sperm whale','Narwhal','Beluga','Porpoise','Bottlenose dolphin','Minke whale'],
      t:[['Whale shark','A whale shark is a fish, the largest there is'],['Manatee','A manatee is closer to elephants'],['Walrus','A walrus is related to seals'],['Basking shark','A basking shark is a fish']]},
    {g:'dinosaurs',m:['Triceratops','Stegosaurus','Velociraptor','Diplodocus','Tyrannosaurus','Brachiosaurus','Ankylosaurus','Iguanodon','Allosaurus'],
      t:[['Pterodactyl','A pterodactyl was a flying reptile, not a dinosaur'],['Plesiosaur','A plesiosaur was a sea reptile, not a dinosaur'],['Mammoth','A mammoth was a mammal'],['Ichthyosaur','An ichthyosaur was a sea reptile, not a dinosaur']]},
    {g:'extinct animals',m:['Dodo','Woolly mammoth','Triceratops','Great auk','Quagga','Moa','Passenger pigeon','Tasmanian tiger','Sabre-toothed cat'],
      t:[['Komodo dragon','Komodo dragons still live in Indonesia'],['Platypus','Platypuses still live in Australia'],['Coelacanth','The coelacanth was thought extinct until 1938, but it is still alive'],['Kakapo','The kakapo is rare, but still alive']]},
    {g:'baby animals',m:['Calf','Foal','Cub','Kitten','Puppy','Lamb','Joey','Fawn','Duckling','Cygnet'],
      t:[['Mare','A mare is a grown-up female horse'],['Ewe','A ewe is a grown-up female sheep'],['Vixen','A vixen is a grown-up female fox'],['Gander','A gander is a grown-up male goose']]},
    {g:'female animals',m:['Ewe','Mare','Hen','Cow','Sow','Doe','Vixen','Lioness','Tigress'],
      t:[['Ram','A ram is a male sheep'],['Stallion','A stallion is a male horse'],['Drake','A drake is a male duck'],['Stag','A stag is a male deer']]},
    {g:'male animals',m:['Ram','Stallion','Drake','Stag','Bull','Boar','Rooster','Gander','Tomcat'],
      t:[['Ewe','A ewe is a female sheep'],['Mare','A mare is a female horse'],['Vixen','A vixen is a female fox'],['Sow','A sow is a female pig']]},
    {g:'homes that animals make or live in',m:['Nest','Den','Burrow','Hive','Web','Lodge','Sett','Warren','Anthill'],
      t:[['Stable','A stable is built by people'],['Herd','A herd is a group of animals'],['Kennel','A kennel is built by people'],['Flock','A flock is a group of birds or sheep']]},
    {g:'words for a group of animals',m:['Herd','Flock','Pack','Swarm','Pride','School','Colony','Gaggle','Litter','Pod'],
      t:[['Den','A den is a home, not a group'],['Cub','A cub is one young animal'],['Burrow','A burrow is a home, not a group'],['Warren','A warren is where rabbits live']]},
    {g:'animals that sleep through winter',m:['Hedgehog','Dormouse','Groundhog','Bat','Chipmunk','Wood frog','Box turtle','Ground squirrel','Marmot'],
      t:[['Reindeer','Reindeer stay awake and dig for food in the snow'],['Arctic fox','Arctic foxes hunt all winter'],['Hare','Hares stay active all winter'],['Wolf','Wolves hunt all winter']]},
    {g:'citrus fruits',m:['Orange','Lemon','Lime','Grapefruit','Mandarin','Pomelo','Kumquat','Clementine','Tangerine','Yuzu'],
      t:[['Peach','A peach is a stone fruit'],['Pineapple','A pineapple is sharp, but not a citrus fruit'],['Apricot','An apricot is a stone fruit'],['Persimmon','A persimmon looks like an orange, but it is not a citrus fruit']]},
    {g:'fruits with one hard stone',m:['Peach','Plum','Cherry','Apricot','Nectarine','Mango','Olive','Damson','Date'],
      t:[['Pear','A pear has a core with small pips'],['Apple','An apple has a core with small pips'],['Grape','A grape has small pips or none'],['Fig','A fig is full of tiny seeds']]},
    {g:'root vegetables',m:['Carrot','Beetroot','Turnip','Parsnip','Radish','Swede','Sweet potato','Cassava','Celeriac'],
      t:[['Celery','We eat the stalks of celery'],['Leek','We eat the leaves and stem of a leek'],['Asparagus','Asparagus is a young shoot'],['Courgette','A courgette is the fruit of its plant']]},
    {g:'vegetables we eat for their leaves',m:['Spinach','Lettuce','Kale','Cabbage','Chard','Rocket','Watercress','Bok choy','Collard greens'],
      t:[['Broccoli','Broccoli is mostly flower buds'],['Cauliflower','Cauliflower is a flower head'],['Cucumber','A cucumber is a fruit with seeds inside'],['Green bean','A green bean is a pod']]},
    {g:'legumes',m:['Pea','Lentil','Chickpea','Soybean','Kidney bean','Peanut','Clover','Broad bean','Black bean'],
      t:[['Cashew','A cashew is the seed of a tree fruit'],['Walnut','A walnut grows on a tree, not in a pod'],['Coffee bean','A coffee bean is the seed of a berry-like fruit'],['Corn','Corn is a grass']]},
    {g:'herbs',m:['Basil','Mint','Parsley','Thyme','Rosemary','Sage','Oregano','Dill','Tarragon','Chives'],
      t:[['Cinnamon','Cinnamon is a spice made from bark'],['Ginger','Ginger is an underground stem'],['Black pepper','Black pepper is a spice made from dried berries'],['Nutmeg','Nutmeg is a spice made from a seed']]},
    {g:'conifers',m:['Pine','Spruce','Fir','Cedar','Larch','Juniper','Cypress','Yew','Redwood'],
      t:[['Holly','Holly is evergreen, but it has flowers and flat leaves'],['Birch','A birch is a broad-leaved tree'],['Eucalyptus','A eucalyptus is evergreen, but it has flowers'],['Beech','A beech is a broad-leaved tree']]},
    {g:'trees that lose their leaves in autumn',m:['Oak','Maple','Birch','Beech','Ash','Elm','Willow','Horse chestnut','Sycamore'],
      t:[['Holly','Holly keeps its leaves all winter'],['Scots pine','A Scots pine keeps its needles all winter'],['Yew','A yew stays green all year'],['Spruce','A spruce keeps its needles all winter']]},
    {g:'plants that grow from bulbs',m:['Tulip','Daffodil','Onion','Garlic','Hyacinth','Snowdrop','Bluebell','Lily','Shallot'],
      t:[['Rose','A rose is a shrub with roots'],['Sunflower','A sunflower grows from a seed each year'],['Potato','A potato is a tuber, not a bulb'],['Ginger','Ginger grows from a creeping underground stem']]},
    {g:'gemstones dug from the ground',m:['Diamond','Ruby','Emerald','Sapphire','Topaz','Amethyst','Opal','Garnet','Aquamarine'],
      t:[['Pearl','A pearl grows inside an oyster'],['Amber','Amber is hardened tree resin'],['Ivory','Ivory comes from tusks'],['Gold','Gold is a metal']]},
    {g:'metals',m:['Gold','Silver','Iron','Copper','Tin','Zinc','Lead','Nickel','Aluminium','Platinum'],
      t:[['Diamond','A diamond is made of carbon, not metal'],['Quartz','Quartz is a mineral made of silicon and oxygen'],['Sulphur','Sulphur is a yellow non-metal'],['Granite','Granite is a rock']]},
    {g:'natural rocks',m:['Granite','Basalt','Marble','Slate','Limestone','Sandstone','Chalk','Obsidian','Pumice'],
      t:[['Brick','A brick is made by people from baked clay'],['Concrete','Concrete is mixed by people'],['Copper','Copper is a metal'],['Amber','Amber is hardened tree resin']]},
    {g:'gases at room temperature',m:['Oxygen','Nitrogen','Helium','Hydrogen','Argon','Neon','Carbon dioxide','Methane','Chlorine'],
      t:[['Mercury','Mercury is a liquid metal at room temperature'],['Sulphur','Sulphur is a yellow solid'],['Iodine','Iodine is a dark solid'],['Bromine','Bromine is a liquid at room temperature']]},
    {g:'moons',m:['Titan','Europa','Io','Ganymede','Callisto','Triton','Phobos','Deimos','Enceladus'],
      t:[['Venus','Venus is a planet and has no moon'],['Pluto','Pluto is a dwarf planet with moons of its own'],['Sirius','Sirius is the brightest star in the night sky'],['Ceres','Ceres is a dwarf planet among the asteroids']]},
    {g:'rivers',m:['Amazon','Nile','Danube','Ganges','Thames','Mississippi','Yangtze','Rhine','Volga'],
      t:[['Baikal','Baikal is the deepest lake in the world'],['Titicaca','Titicaca is a lake high in the Andes'],['Kalahari','The Kalahari is a desert'],['Caspian','The Caspian has no way out to the ocean: it is an inland sea']]},
    {g:'mountains',m:['Everest','K2','Kilimanjaro','Fuji','Mont Blanc','Denali','Matterhorn','Aconcagua','Ben Nevis'],
      t:[['Gobi','The Gobi is a desert'],['Titicaca','Titicaca is a lake high in the Andes'],['Loch Ness','Loch Ness is a lake'],['Zambezi','The Zambezi is a river']]},
    {g:'deserts',m:['Sahara','Gobi','Kalahari','Atacama','Mojave','Namib','Sonoran','Thar','Negev'],
      t:[['Serengeti','The Serengeti is a grassy plain'],['Pampas','The Pampas is grassland'],['Everglades','The Everglades is a wetland'],['Andes','The Andes is a mountain range']]},
    {g:'bones',m:['Femur','Tibia','Skull','Rib','Humerus','Radius','Ulna','Pelvis','Fibula'],
      t:[['Biceps','The biceps is a muscle'],['Achilles','The Achilles is a tendon'],['Retina','The retina is part of the eye'],['Aorta','The aorta is a blood vessel']]},
    {g:'organs of the body',m:['Heart','Liver','Lungs','Kidneys','Brain','Stomach','Skin','Pancreas','Spleen'],
      t:[['Femur','The femur is a bone'],['Biceps','The biceps is a muscle'],['Achilles','The Achilles is a tendon'],['Enamel','Enamel is the outside of a tooth']]},
    {g:'natural disasters',m:['Earthquake','Hurricane','Tsunami','Flood','Drought','Avalanche','Landslide','Tornado','Volcanic eruption'],
      t:[['Eclipse','An eclipse is only a shadow in space'],['Rainbow','A rainbow is harmless light'],['Oil spill','An oil spill is caused by people'],['High tide','High tides come and go every day']]},
    {g:'bodies of water',m:['Lake','River','Ocean','Pond','Stream','Lagoon','Sea','Bay','Fjord'],
      t:[['Peninsula','A peninsula is land with water on three sides'],['Delta','A delta is land built up at the mouth of a river'],['Dune','A dune is a hill of sand'],['Isthmus','An isthmus is a narrow strip of land']]}
  ];
  /* rounds, words shown */
  const CFGS=[{r:4,n:5},{r:4,n:5},{r:6,n:5},{r:6,n:6},{r:8,n:6}], MOST=8;

  GEN.odd=function(lv,opts){
    const L=typeof lv==='number'?lv:diffLv();
    const CFG=CFGS[L]||CFGS[0];
    /* the groups are dealt out day by day, so one does not come back until the rest have had their turn */
    const rounds=shuffle(daily(SETS,MOST,'odd')).slice(0,CFG.r).map(S=>{ const odd=pick(S.t); return {g:S.g,odd:odd.slice(),items:shuffle(shuffle(S.m).slice(0,CFG.n-1).concat([odd[0]]))}; });
    return {rounds};
  };

  IMPL.odd=function(el,preset){
    /* days saved on the server before this had one round with pictures: those are made here instead, from the same day's seed */
    const CFG=CFGS[diffLv()]||CFGS[0];
    /* and puzzles saved with the old, longer rounds */
    const rounds=(preset&&Array.isArray(preset.rounds)&&preset.rounds.length===CFG.r&&preset.rounds[0].items.length===CFG.n?preset:GEN.odd(diffLv())).rounds;
    let ri=0,total=0,busy=false,picked=null,hinted=false,advTok=0,canAdvance=false,skipT=null,advT=null;
    let wrapEl=null, msgEl=null, itemBtns=[], shownAt=0, retried=false;
    const per=100/rounds.length;
    const isOdd=(Q,it)=>it===Q.odd[0];
  function draw(){
    pips(ri,rounds.length);
    const Q=rounds[ri];
    el.innerHTML='<div class="gwrap">'+
      '<div class="gcue">Tap the odd one out</div>'+
      '<div class="oddgrid">'+Q.items.map((it,i)=>
        '<button class="tac oddb" data-i="'+i+'">'+it+'</button>'
      ).join('')+'</div>'+
      gMsg('Round '+(ri+1)+' of '+rounds.length)+'</div>';
    wrapEl=el.querySelector('.gwrap');
    msgEl=el.querySelector('.gmsg');
    itemBtns=Array.from(el.querySelectorAll('.oddb'));
    shownAt=performance.now();
  }
  function advance(){
    if(!busy) return;
    gCancel(skipT); gCancel(advT); skipT=null; advT=null;
    advTok++; canAdvance=false; ri++; picked=null; busy=false; hinted=false; retried=false;
    if(ri<rounds.length) draw(); else showResult(Math.round(total));
  }
  function pickItem(idx){
    const Q=rounds[ri]; if(busy||gPaused||idx<0||idx>=Q.items.length||performance.now()-shownAt<250) return;
    /* the first slip in each round gets one more try for fewer points */
    if(!isOdd(Q,Q.items[idx])&&!retried){ retried=true; sfx('bad'); const b=itemBtns[idx];
      if(b){ b.classList.add('bad','shake'); b.disabled=true; b.style.pointerEvents='none'; }
      if(msgEl){ msgEl.className='gmsg bad'; msgEl.innerHTML='<span class="a-fade">Not that one — one more try</span>'; } return; }
    busy=true; picked=idx; canAdvance=false;
    const ok=isOdd(Q,Q.items[picked]);
    if(ok){ total+=(retried?.4:1)*(hinted?per*.6:per); sfx('good'); } else sfx('bad');
    if(wrapEl) wrapEl.classList.add('busy');
    for(let i=0;i<itemBtns.length;i++){
      const b=itemBtns[i], it=Q.items[i];
      b.classList.remove('hintglow');
      b.disabled=true;
      b.style.pointerEvents='none';
      if(isOdd(Q,it)){
        b.classList.add('good','ok');
        if(i===picked) b.classList.add('a-pop');
      } else if(i===picked){
        b.classList.add('bad','shake');
      } else {
        b.classList.add('dim');
      }
    }
    if(msgEl){
      msgEl.className='gmsg '+(ok?'ok':'bad');
      msgEl.innerHTML='<span class="a-fade">'+esc(Q.odd[1])+'.</span>';
    }
    const myTok=++advTok;
    skipT=gLater(()=>{ if(myTok===advTok) canAdvance=true; },180);
    advT=gLater(()=>{ if(myTok===advTok) advance(); },ok?1100:2000); /* time to read why; a tap moves on sooner */
  }
  el.onpointerdown=e=>{
    if(e.button>0||gPaused) return;
    if(busy){ if(canAdvance){ e.preventDefault(); advance(); } return; }
    const b=e.target.closest('.oddb'); if(b&&!b.disabled){ e.preventDefault(); pickItem(+b.dataset.i); }
  };
  el.onclick=e=>{
    if(e.detail!==0||gPaused) return;
    if(busy){ if(canAdvance) advance(); return; }
    const b=e.target.closest('.oddb'); if(b&&!b.disabled) pickItem(+b.dataset.i);
  };
  function onKey(e){
    if(gPaused||e.repeat||e.metaKey||e.ctrlKey||e.altKey) return;
    if(busy){
      if(canAdvance&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); advance(); }
      return;
    }
    if(e.key>='1'&&e.key<='9'){
      const idx=+e.key-1;
      if(idx<rounds[ri].items.length){ e.preventDefault(); pickItem(idx); }
    }
  }
  gOn(document,'keydown',onKey);
  gSolve(()=>({a:rounds.map((Q,i)=>(i+1)+'. '+Q.odd[0]+': '+Q.odd[1]),s:rounds.map((Q,i)=>(i+1)+'. The rest are '+Q.g+': '+Q.items.filter(x=>x!==Q.odd[0]).join(', '))}));
  gHint(()=>{
    if(busy||hinted) return hinted?'Most of these are '+rounds[ri].g:null;
    return ()=>{
      hinted=true;
      const Q=rounds[ri];
      let shown=0;
      for(let i=0;i<Q.items.length&&shown<2;i++){
        if(!isOdd(Q,Q.items[i])&&itemBtns[i]){ itemBtns[i].classList.add('hintglow'); shown++; }
      }
      hintShow(el,'Most of these are '+Q.g);
    };
  });
  draw();
  };
})();
