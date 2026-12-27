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
 *   Animals get all of this from quadruped.js by describing their shape and coat (a bird sets `biped`).
 *
 *   createBaby({ ..., parent }) returns the same kind of thing; it follows its parent by itself.
 *
 *   view: where the camera looks (x ahead of the feet, height) and how far away it sits.
 *   lives: which home in homes.js; home: starting spot from the middle of it [x, z, heading].
 */
import { createCrocodile, createCrocodileBaby } from './crocodile.js';
import { createElephant, createElephantBaby } from './elephant.js';
import { createFlamingo, createFlamingoBaby } from './flamingo.js';
import { createGazelle, createGazelleBaby } from './gazelle.js';
import { createGiraffe, createGiraffeBaby } from './giraffe.js';
import { createHippo, createHippoBaby } from './hippo.js';
import { createLion, createLionBaby } from './lion.js';
import { createMeerkat, createMeerkatBaby } from './meerkat.js';
import { createOstrich, createOstrichBaby } from './ostrich.js';
import { createRhino, createRhinoBaby } from './rhino.js';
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
};
