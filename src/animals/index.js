/*
 * The zoo's residents. Models may come from anywhere (sculpted in code, downloaded, scanned),
 * but each one is wrapped to follow the same contract so they all belong to one world:
 *
 *   create({ sound, onHearts, herd, small }) returns   (herd: everyone in the meadow, so they keep apart)
 *     root     THREE.Group: faces +X, feet on y = 0, real size in metres
 *     hit      invisible box for tapping
 *     update(dt, time)
 *     state radius
 *     enter(x, z, heading) detail(distance, max)
 *     walkTo(point) play(x, z) gallop() hello() feed() hop() magic(on) night(on)
 *
 *   Look: matte MeshStandardMaterial coats (roughness about 0.8), short shell fur where the
 *   animal has fur, glossy dark eyes with two highlights, and lights and shadows from world.js only.
 *   Animals get all of this from quadruped.js by describing their shape and coat (a bird sets `biped`); those that
 *   swim get it from swimmer.js, and their materials are made `wet` (see sea.js).
 *
 *   createBaby({ ..., parent }) returns the same kind of thing; it follows its parent by itself.
 *
 *   view: where the camera looks (x ahead of the feet, height) and how far away it sits.
 *   quiet: what to say instead, when it has no voice.
 *   lives: which home in homes.js; home: starting spot from the middle of it [x, z, heading].
 */
import { createBeluga, createBelugaBaby } from './beluga.js';
import { createCrocodile, createCrocodileBaby } from './crocodile.js';
import { createDolphin, createDolphinBaby } from './dolphin.js';
import { createElephant, createElephantBaby } from './elephant.js';
import { createFlamingo, createFlamingoBaby } from './flamingo.js';
import { createGazelle, createGazelleBaby } from './gazelle.js';
import { createGiraffe, createGiraffeBaby } from './giraffe.js';
import { createHippo, createHippoBaby } from './hippo.js';
import { createLion, createLionBaby } from './lion.js';
import { createManta, createMantaBaby } from './manta.js';
import { createMeerkat, createMeerkatBaby } from './meerkat.js';
import { createOctopus, createOctopusBaby } from './octopus.js';
import { createOrca, createOrcaBaby } from './orca.js';
import { createOstrich, createOstrichBaby } from './ostrich.js';
import { createRhino, createRhinoBaby } from './rhino.js';
import { createSealion, createSealionBaby } from './sealion.js';
import { createHammerhead, createHammerheadBaby, createReefShark, createReefSharkBaby } from './shark.js';
import { createTurtle, createTurtleBaby } from './turtle.js';
import { createWarthog, createWarthogBaby } from './warthog.js';
import { createZebra, createZebraBaby } from './zebra.js';

// The zoo's residents. Add an animal here with the same shape.
export const animals = {
  zebra: {
    name: 'Zebra',
    create: createZebra,
    createBaby: createZebraBaby,
    view: { focus: [0.25, 1.0], distance: 5.7, height: 2.1 },
    lives: 'savanna', home: [-5.7, 2.9, -0.2],
    facts: [
      'Every zebra has its own stripes. No two zebras match!',
      'Zebras can sleep standing up.',
      'A group of zebras is called a dazzle.',
      'Zebra stripes help keep biting flies away.',
      'A baby zebra can stand and run soon after it is born.',
      'Zebras can run as fast as a car driving through town.',
      'Zebras spend most of the day munching grass.',
    ],
  },
  giraffe: {
    name: 'Giraffe',
    create: createGiraffe,
    createBaby: createGiraffeBaby,
    view: { focus: [0.45, 2.15], distance: 9.4, height: 4.4 },
    lives: 'savanna', home: [3.4, -5.7, -0.45],
    facts: [
      'Giraffes are the tallest animals in the world!',
      'A giraffe has a long, dark purple tongue.',
      'Your neck and a giraffe’s neck have the same number of bones: seven!',
      'Every giraffe has its own pattern of patches.',
      'A newborn giraffe is as tall as a grown-up.',
      'Giraffes hum to each other at night.',
      'Giraffes love to eat leaves from the tops of trees.',
    ],
  },
  lion: {
    name: 'Lion',
    create: createLion,
    createBaby: createLionBaby,
    view: { focus: [0.25, 0.85], distance: 5, height: 1.75 },
    lives: 'rocks', home: [-0.5, -3.5, -0.75],
    facts: [
      'A lion family is called a pride.',
      'You can hear a lion roar from very, very far away!',
      'Lions love naps. They can sleep up to twenty hours a day!',
      'Only father lions grow big fluffy manes.',
      'Baby lions are called cubs, and they are born with spots.',
      'A lion’s tongue is rough, like sandpaper.',
    ],
  },
  elephant: {
    name: 'Elephant',
    create: createElephant,
    createBaby: createElephantBaby,
    view: { focus: [0.5, 1.5], distance: 8, height: 3.1 },
    lives: 'savanna', home: [-1.5, -1, -0.2],
    facts: [
      'Elephants are the biggest animals on land!',
      'An elephant’s trunk has no bones in it at all.',
      'Elephants flap their big ears to cool down.',
      'Elephants spray water with their trunks to take a shower.',
      'Elephants cannot jump!',
      'A grandmother elephant often leads the family.',
      'Baby elephants suck their trunks, like you might suck your thumb.',
    ],
  },
  hippo: {
    name: 'Hippo',
    create: createHippo,
    createBaby: createHippoBaby,
    view: { focus: [0.45, 0.9], distance: 7, height: 1.9 },
    lives: 'wetland', home: [-1.4, 1.6, -0.5],
    facts: [
      'A hippo can open its mouth wider than you are tall!',
      'Hippos spend most of the day in the water to stay cool.',
      'Hippos cannot really swim. They walk along the bottom!',
      'Hippo skin makes its own pink sunscreen.',
      'Baby hippos can drink milk under water.',
      'A hippo can close its ears and nose when it dives.',
      'At night, hippos come out of the water to eat grass.',
    ],
  },
  rhino: {
    name: 'Rhino',
    create: createRhino,
    createBaby: createRhinoBaby,
    view: { focus: [0.4, 1.0], distance: 7, height: 2.1 },
    lives: 'savanna', home: [-6.3, -2.6, -0.35],
    facts: [
      'A rhino’s horn is made of the same stuff as your fingernails.',
      'Rhinos love rolling in mud. It keeps their skin cool.',
      'Rhinos cannot see very well, but they can smell and hear very well.',
      'A group of rhinos is called a crash!',
      'Little birds ride on rhinos and eat the bugs on their skin.',
      'Baby rhinos are born without a horn.',
      'Rhinos are big and heavy, but they can run faster than you!',
    ],
  },
  gazelle: {
    name: 'Gazelle',
    create: createGazelle,
    createBaby: createGazelleBaby,
    view: { focus: [0.15, 0.72], distance: 4.3, height: 1.6 },
    lives: 'savanna', home: [-0.9, 6.3, -0.3],
    facts: [
      'Happy gazelles bounce high in the air on straight legs. It is called pronking!',
      'Gazelles are some of the fastest runners in the world.',
      'Gazelles can zigzag quickly to get away from a cheetah.',
      'A baby gazelle is called a fawn, and it hides in the tall grass.',
      'Gazelles keep looking up while they eat, to stay safe.',
      'A gazelle can go a long time without drinking, because juicy leaves have water in them.',
    ],
  },
  flamingo: {
    name: 'Flamingo',
    create: createFlamingo,
    createBaby: createFlamingoBaby,
    view: { focus: [0.12, 0.8], distance: 4.1, height: 1.65 },
    lives: 'wetland', home: [3.4, 3.1, -0.6],
    facts: [
      'Flamingos turn pink because of the food they eat!',
      'Baby flamingos are fluffy and grey.',
      'Flamingos eat with their heads upside down.',
      'Flamingos can sleep standing on one leg.',
      'A big group of flamingos is called a flamboyance!',
      'Flamingos dance together, all at the same time.',
      'The bend in a flamingo’s leg is its ankle, not its knee.',
    ],
  },
  ostrich: {
    name: 'Ostrich',
    create: createOstrich,
    createBaby: createOstrichBaby,
    view: { focus: [0.2, 1.25], distance: 6, height: 2.5 },
    lives: 'savanna', home: [7.4, -1.6, 3.5],
    facts: [
      'Ostriches are the biggest birds in the world!',
      'Ostriches cannot fly, but they run faster than any other bird.',
      'An ostrich egg is the biggest egg of any bird.',
      'An ostrich’s eye is bigger than its brain!',
      'Ostriches have only two toes on each foot.',
      'Ostriches swallow little stones to help mash up their food.',
      'Father ostriches dance by swaying and waving their wings.',
      'Ostriches do not really hide their heads in the sand.',
    ],
  },
  warthog: {
    name: 'Warthog',
    create: createWarthog,
    createBaby: createWarthogBaby,
    view: { focus: [0.25, 0.5], distance: 3.6, height: 1.25 },
    lives: 'rocks', home: [5.2, 2.2, -2.6],
    facts: [
      'When a warthog runs, its tail stands straight up like a little flag!',
      'Warthogs kneel down on their front legs to eat.',
      'Warthogs love mud. It keeps them cool, and keeps the flies away.',
      'The bumps on a warthog’s face are called warts.',
      'Warthogs sleep in holes under the ground, and they go in backwards!',
      'Baby warthogs are called piglets.',
      'A warthog digs with its strong nose.',
    ],
  },
  meerkat: {
    name: 'Meerkat',
    create: createMeerkat,
    createBaby: createMeerkatBaby,
    view: { focus: [0.02, 0.35], distance: 2.7, height: 0.82 },
    lives: 'rocks', home: [-6.1, 1.2, -0.5],
    facts: [
      'Meerkats stand up tall to look out for danger.',
      'One meerkat keeps watch while the others play and eat.',
      'A family of meerkats is called a mob!',
      'Meerkats live in tunnels under the ground, with lots of front doors.',
      'A meerkat uses its tail like a third leg when it stands up.',
      'Meerkats love to warm their tummies in the morning sun.',
      'Grown-up meerkats teach their pups how to catch food.',
    ],
  },
  crocodile: {
    name: 'Crocodile',
    create: createCrocodile,
    createBaby: createCrocodileBaby,
    view: { focus: [0.25, 0.3], distance: 5.4, height: 1.45 },
    lives: 'wetland', home: [-5.2, 6.6, -0.35],
    facts: [
      'Crocodiles were already here when dinosaurs were alive!',
      'A crocodile’s eyes and nose are on top of its head, so it can peek out of the water.',
      'Crocodiles cannot chew. They swallow their food whole!',
      'A mother crocodile carries her babies in her mouth, very gently.',
      'Baby crocodiles call to their mother from inside the egg.',
      'Crocodiles lie in the sun with their mouths open.',
      'When a crocodile loses a tooth, a new one grows.',
      'Crocodiles like to play too. Some play with pink flowers!',
    ],
  },
  orca: {
    name: 'Orca',
    create: createOrca,
    createBaby: createOrcaBaby,
    view: { focus: [0.2, 0.3], distance: 12.5, height: 1, leaps: ['run'] },
    lives: 'aquarium', home: [-3, 2, 0.2],
    facts: [
      'An orca is the biggest dolphin of all!',
      'Orcas slap fish with their tails to catch them.',
      'Each orca family has its own way of talking.',
      'The white patch is not the orca’s eye. The eye is just below it.',
      'Many orcas stay with their mothers for their whole lives.',
      'A baby orca’s white parts look orange at first.',
      'Orcas pop their heads out of the water to look around. It is called spyhopping!',
    ],
  },
  beluga: {
    name: 'White Whale',
    create: createBeluga,
    createBaby: createBelugaBaby,
    view: { focus: [0.2, 0.2], distance: 9, height: 0.8 },
    lives: 'aquarium', home: [4, 4, 2.6],
    facts: [
      'White whales are also called belugas.',
      'Baby white whales are born gray. They turn white when they grow up.',
      'White whales sing and chirp so much that sailors called them sea canaries.',
      'A white whale can turn its head to look at you. Most whales cannot!',
      'White whales suck up their food like a vacuum cleaner.',
      'White whales live in the icy cold Arctic sea.',
      'The round bump on its head is called a melon, and it can change shape!',
    ],
  },
  dolphin: {
    name: 'Dolphin',
    create: createDolphin,
    createBaby: createDolphinBaby,
    view: { focus: [0.1, 0.1], distance: 6.6, height: 0.6, leaps: ['run', 'toy'] },
    lives: 'aquarium', home: [1, -4, 0.5],
    facts: [
      'Dolphins are not fish. They come up to the top to breathe air.',
      'A dolphin breathes through a hole on top of its head.',
      'Dolphins sleep with one eye open!',
      'Every dolphin has its own whistle. It is like a name.',
      'Dolphins click, and listen to the echo, to find fish.',
      'A dolphin swallows its fish whole.',
      'A baby dolphin is called a calf, and it swims right beside its mother.',
    ],
  },
  reefshark: {
    name: 'Reef Shark',
    create: createReefShark,
    createBaby: createReefSharkBaby,
    view: { focus: [0.05, 0.05], distance: 4.6, height: 0.4 },
    lives: 'aquarium', home: [-6, -3, 1.2],
    quiet: 'Shh! Sharks have no voice. The shark says hello with a wiggle.',
    facts: [
      'Sharks have no bones! Their insides are bendy, like your ears.',
      'This shark has black tips on its fins.',
      'Sharks are fish. They breathe with gills, under the water.',
      'When a shark loses a tooth, a new one moves in.',
      'A baby shark is called a pup, and it can take care of itself right away.',
      'A reef shark never stops swimming, even when it rests.',
      'Shark skin feels rough, like sandpaper.',
    ],
  },
  hammerhead: {
    name: 'Hammerhead',
    create: createHammerhead,
    createBaby: createHammerheadBaby,
    view: { focus: [0.1, 0.1], distance: 6.4, height: 0.6 },
    lives: 'aquarium', home: [6, -5, 2.2],
    quiet: 'Shh! Sharks have no voice. The hammerhead says hello with a wiggle.',
    facts: [
      'A hammerhead shark has one eye at each end of its wide head.',
      'A hammerhead can feel animals hiding under the sand.',
      'When a hammerhead pup is born, its head is soft and round.',
      'Hammerheads often swim together in a big group.',
      'Little fish nibble hammerheads to keep them clean.',
      'A hammerhead’s mouth is underneath its head.',
    ],
  },
  turtle: {
    name: 'Sea Turtle',
    create: createTurtle,
    createBaby: createTurtleBaby,
    view: { focus: [0.1, 0.1], distance: 5.2, height: 0.5 },
    lives: 'aquarium', home: [-2, 7, 0.8],
    quiet: 'Shh! Sea turtles are very quiet. The turtle waves its flippers instead.',
    facts: [
      'A sea turtle has flippers, not feet.',
      'Green sea turtles eat seagrass and algae.',
      'Little fish nibble a turtle’s shell to keep it clean.',
      'A sleeping sea turtle can stay under the water for hours.',
      'Sea turtles come up to the top to breathe air.',
      'Baby turtles hatch from eggs in the warm sand.',
      'A sea turtle can swim very, very far across the sea.',
    ],
  },
  octopus: {
    name: 'Octopus',
    create: createOctopus,
    createBaby: createOctopusBaby,
    view: { focus: [0.05, 0.1], distance: 4.4, height: 0.5 },
    lives: 'aquarium', home: [7, 2, 1],
    quiet: 'Shh! An octopus has no voice. It says hello with a wave.',
    facts: [
      'An octopus has eight arms!',
      'An octopus has three hearts.',
      'An octopus can change its colour.',
      'An octopus squirts water to zoom away. It swims backwards!',
      'An octopus walks on the sand with its arms.',
      'When an octopus is scared, it squirts a cloud of ink.',
      'Octopuses are very clever. Some like to play with bottles!',
    ],
  },
  manta: {
    name: 'Manta Ray',
    create: createManta,
    createBaby: createMantaBaby,
    view: { focus: [0, 0], distance: 8.6, height: 0.6, leaps: ['toy'] },
    lives: 'aquarium', home: [2, 8, 3],
    quiet: 'Shh! Manta rays have no voice. It turns a loop to say hello.',
    facts: [
      'A manta ray flaps its fins like wings.',
      'Manta rays eat tiny animals called plankton.',
      'Manta rays turn head over heels to catch their food.',
      'Two scoops beside its mouth help push the food in.',
      'A manta ray can jump right out of the water!',
      'Manta rays are fish, and they breathe with gills.',
    ],
  },
  sealion: {
    name: 'Sea Lion',
    create: createSealion,
    createBaby: createSealionBaby,
    view: { focus: [0.15, 0.1], distance: 6, height: 0.6, leaps: ['run'] },
    lives: 'aquarium', home: [-8, 1, 0.4],
    facts: [
      'Sea lions bark like dogs.',
      'Young sea lions love to play with starfish.',
      'A sea lion has little ears you can see.',
      'A sea lion sleeps at the top with a flipper in the air.',
      'A mother sea lion knows her baby by its smell.',
      'Sea lions can jump out of the water while they swim.',
      'Sea lions come up to the top to breathe air.',
    ],
  },
};
