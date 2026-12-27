# Twiggy Genie image credits

## Food, categories, restaurants and avatar

OpenAI image generation in this workspace produced new illustrations for Phase 8.5. Four sheets were split into 48 local WebP images under `public/images/food`. The final two tiles are generic cuisine compositions. The same library supplies category circles and restaurant covers. The original transparent concept is `public/images/genie.webp`. The current avatar and WebGL fallback, `public/images/genie-chef.webp`, are a transparent 960-pixel render from the app's own Three.js canvas captured in Chromium. Original geometry, reflection map, eyelids and choreography live in `src/components/genie/model.ts` and `scene.ts`. The earlier generated table scene in `public/food/tandoori-table.webp` remains on the account pages and in the landing walkthrough.

Generated assets are subject to the applicable OpenAI terms for outputs. No separate stock licence or claim of exclusivity. These illustrative images do not document specific restaurant portions or establish ingredients, dietary eligibility or allergen safety. All those checks use catalogue metadata and commerce policies.

Plus Jakarta Sans and Fraunces are self-hosted through Fontsource Variable under the SIL Open Font License 1.1. The installed packages include their licence texts. Icons come from Lucide React under its ISC licence with the bundled Feather attribution.

## Tile index in row order

1. Mysore Masala Dosa — `mysore-masala-dosa.webp`
2. Chettinad Chicken — `chettinad-chicken.webp`
3. Rava Upma — `rava-upma.webp`
4. Idli Sambar — `idli-sambar.webp`
5. Medu Vada — `medu-vada.webp`
6. Masala Dosa — `masala-dosa.webp`
7. Lemon Rice — `lemon-rice.webp`
8. Veg Manchurian — `veg-manchurian.webp`
9. Kung Pao Chicken — `kung-pao-chicken.webp`
10. Chilli Paneer — `chilli-paneer.webp`
11. Schezwan Fried Rice — `schezwan-fried-rice.webp`
12. Egg Fried Rice — `egg-fried-rice.webp`
13. Veg Hakka Noodles — `veg-hakka-noodles.webp`
14. Paneer Biryani — `paneer-biryani.webp`
15. Egg Biryani — `egg-biryani.webp`
16. Veg Dum Biryani — `veg-dum-biryani.webp`
17. Mutton Biryani — `mutton-biryani.webp`
18. Hyderabadi Chicken Biryani — `hyderabadi-chicken-biryani.webp`
19. Pav Bhaji — `pav-bhaji.webp`
20. Vada Pav — `vada-pav.webp`
21. Pani Puri — `pani-puri.webp`
22. Dabeli — `dabeli.webp`
23. Bhel Puri — `bhel-puri.webp`
24. Chicken Kathi Roll — `chicken-kathi-roll.webp`
25. Sprouts Chaat — `sprouts-chaat.webp`
26. Paneer Tikka Salad — `paneer-tikka-salad.webp`
27. Millet Khichdi — `millet-khichdi.webp`
28. Grilled Chicken Bowl — `grilled-chicken-bowl.webp`
29. Quinoa Salad — `quinoa-salad.webp`
30. Rasmalai — `rasmalai.webp`
31. Fruit Custard — `fruit-custard.webp`
32. Peanut Chikki — `peanut-chikki.webp`
33. Gulab Jamun — `gulab-jamun.webp`
34. Chocolate Brownie — `chocolate-brownie.webp`
35. Jeera Rice — `jeera-rice.webp`
36. Chole Bhature — `chole-bhature.webp`
37. Dal Makhani — `dal-makhani.webp`
38. Aloo Paratha — `aloo-paratha.webp`
39. Rogan Josh — `rogan-josh.webp`
40. Butter Chicken — `butter-chicken.webp`
41. Paneer Butter Masala — `paneer-butter-masala.webp`
42. Kadai Paneer — `kadai-paneer.webp`
43. Veg Thali — `veg-thali.webp`
44. Fish Fry — `fish-fry.webp`
45. Crab Masala — `crab-masala.webp`
46. Prawn Curry — `prawn-curry.webp`
47. Vegetable Chinese feast — `vegetable-chinese-feast.webp`
48. Indian sweets assortment — `indian-sweets-assortment.webp`

## Generation prompts

### Sheet 1

Generate a landscape 4:3 photographic contact sheet, EXACTLY 4 columns and 3 rows of 12 different edge to edge square Indian food photographs, identical sized square panels, NO gutters, NO lines, NO lettering. Each square is a separate high-end restaurant menu photograph, overhead or slightly angled, center the food in each tile, lush natural side lighting, close up vibrant colorful textured appetizing realistic details, Indian ceramic bowls on warm stone and wood, appropriate garnishes. Accurate vegetarian food where specified, no meat in rice except explicit meat dishes. In exact reading order: row 1 from left to right Mysore Masala Dosa; Chettinad Chicken; Rava Upma; Idli Sambar. row 2 from left to right Medu Vada; Masala Dosa; Lemon Rice; Veg Manchurian. row 3 from left to right Kung Pao Chicken; Chilli Paneer; Schezwan Fried Rice; Egg Fried Rice

### Sheet 2

Generate a landscape 4:3 photographic contact sheet, EXACTLY 4 columns and 3 rows of 12 different edge to edge square Indian food photographs, identical sized square panels, NO gutters, NO lines, NO lettering. Each square is a separate high-end restaurant menu photograph, overhead or slightly angled, center the food in each tile, lush natural side lighting, close up vibrant colorful textured appetizing realistic details, Indian ceramic bowls on warm stone and wood, appropriate garnishes. Accurate vegetarian food where specified, no meat in rice except explicit meat dishes. In exact reading order: row 1 from left to right Veg Hakka Noodles; Paneer Biryani; Egg Biryani; Veg Dum Biryani. row 2 from left to right Mutton Biryani; Hyderabadi Chicken Biryani; Pav Bhaji; Vada Pav. row 3 from left to right Pani Puri; Dabeli; Bhel Puri; Chicken Kathi Roll

### Sheet 3

Generate a landscape 4:3 photographic contact sheet, EXACTLY 4 columns and 3 rows of 12 different edge to edge square Indian food photographs, identical sized square panels, NO gutters, NO lines, NO lettering. Each square is a separate high-end restaurant menu photograph, overhead or slightly angled, center the food in each tile, lush natural side lighting, close up vibrant colorful textured appetizing realistic details, Indian ceramic bowls on warm stone and wood, appropriate garnishes. Accurate vegetarian food where specified, no meat in rice except explicit meat dishes. In exact reading order: row 1 from left to right Sprouts Chaat; Paneer Tikka Salad; Millet Khichdi; Grilled Chicken Bowl. row 2 from left to right Quinoa Salad; Rasmalai; Fruit Custard; Peanut Chikki. row 3 from left to right Gulab Jamun; Chocolate Brownie; Jeera Rice; Chole Bhature

### Sheet 4

Generate a landscape 4:3 photographic contact sheet, EXACTLY 4 columns and 3 rows of 12 different edge to edge square Indian food photographs, identical sized square panels, NO gutters, NO lines, NO lettering. Each square is a separate high-end restaurant menu photograph, overhead or slightly angled, center the food in each tile, lush natural side lighting, close up vibrant colorful textured appetizing realistic details, Indian ceramic bowls on warm stone and wood, appropriate garnishes. Accurate vegetarian food where specified, no meat in rice except explicit meat dishes. In exact reading order: row 1 from left to right Dal Makhani; Aloo Paratha; Rogan Josh; Butter Chicken. row 2 from left to right Paneer Butter Masala; Kadai Paneer; Veg Thali; Fish Fry. row 3 from left to right Crab Masala; Prawn Curry; Vegetable Chinese feast; Indian sweets assortment

### Avatar

Transparent background. An original adorable polished 3D toy character, smiling floating tangerine orange food genie, round orange head with a big warm ivory oval face patch, two vertical shiny espresso oval eyes with catchlights, curved smiling mouth, peach blush cheeks, jaunty puffy white chef toque with gold band, tiny mitten arms waving hello, short curved orange magical wisp tail rising from a small shiny golden serving bowl. Premium animated movie quality, soft studio illumination, soft contact shadows, full body, front view, center square, fill frame. No letters.
