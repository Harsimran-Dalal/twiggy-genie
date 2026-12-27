# Catalogue integrity audit

Audited 120 restaurants, 3000 dishes and 46 dish families across 6 cities.
Flagged 44 original names. The alias file contains 44 corrections.
The former generic cover would lack menu or cuisine support at 15 restaurants. Current representative image mismatches total 0.
Across 276 family and city pairs the old text concatenation had 4 false positives and 0 false negatives. The corrected matcher had 0 false positives and 0 false negatives.

The offline audit assumes open restaurants, no diet restrictions and an unlimited price and delivery window. It calculates illustrative ETAs at the competition city-centre coordinates and the default travel speed. Actual delivery depends on the customer's location and is checked separately through commerce.

Bengaluru dosa previously matched R001, R007, R025, R085, R097. Correct matches are R001 (7 dishes), R085 (8 dishes).
For the narrower Masala Dosa query the eligible restaurants are R001, R085.

| ID | City | Cuisine | Canonical name | Display name | Representative dish | Reason |
|---|---|---|---|---|---|---|
| R001 | Bengaluru | South Indian | Chaat Hub 1 | The Dosa House | Idli Sambar (Combo) | Original name suggests chaat; no matching menu item. Alias reflects declared cuisine and menu. |
| R002 | Mumbai | South Indian | Dosa Express 2 | Dosa Express 2 | Rava Upma (Large) | No unsupported food-specific claim detected. |
| R003 | Delhi | Chinese | Royal Point 3 | Royal Point 3 | Chilli Paneer | No unsupported food-specific claim detected. |
| R004 | Hyderabad | Biryani | Royal Corner 4 | Royal Corner 4 | Paneer Biryani | No unsupported food-specific claim detected. |
| R005 | Pune | Street Food | Tadka Junction 5 | Tadka Junction 5 | Pav Bhaji | No unsupported food-specific claim detected. |
| R006 | Chennai | Healthy | Sweet House 6 | Grain & Greens | Millet Khichdi (Regular) | Original name suggests dessert; no matching menu item. Alias reflects declared cuisine and menu. |
| R007 | Bengaluru | Desserts | Dosa Junction 7 | Sugar & Spoon | Gulab Jamun (Regular) | Original name suggests dosa; no matching menu item. Alias reflects declared cuisine and menu. |
| R008 | Mumbai | Street Food | Dosa Cafe 8 | Gully Bites | Chicken Kathi Roll (Combo) | Original name suggests dosa; no matching menu item. Alias reflects declared cuisine and menu. |
| R009 | Delhi | North Indian | Dragon Express 9 | Dragon Express 9 | Kadai Paneer (Regular) | No unsupported food-specific claim detected. |
| R010 | Hyderabad | South Indian | Tiffin Hub 10 | Tiffin Hub 10 | Chettinad Chicken | No unsupported food-specific claim detected. |
| R011 | Pune | Chinese | Desi Darbar 11 | Desi Darbar 11 | Egg Fried Rice | No unsupported food-specific claim detected. |
| R012 | Chennai | Biryani | Desi House 12 | Desi House 12 | Egg Biryani (Large) | No unsupported food-specific claim detected. |
| R013 | Bengaluru | Street Food | Spice Junction 13 | Spice Junction 13 | Bhel Puri | No unsupported food-specific claim detected. |
| R014 | Mumbai | Healthy | Urban Kitchen 14 | Urban Kitchen 14 | Grilled Chicken Bowl (Special) | No unsupported food-specific claim detected. |
| R015 | Delhi | Seafood | Spice Kitchen 15 | Spice Kitchen 15 | Fish Fry (Special) | No unsupported food-specific claim detected. |
| R016 | Hyderabad | Seafood | Spice Kitchen 16 | Spice Kitchen 16 | Crab Masala (Special) | No unsupported food-specific claim detected. |
| R017 | Pune | North Indian | Masala Kitchen 17 | Masala Kitchen 17 | Butter Chicken (Special) | No unsupported food-specific claim detected. |
| R018 | Chennai | South Indian | Masala Junction 18 | Masala Junction 18 | Chettinad Chicken | No unsupported food-specific claim detected. |
| R019 | Bengaluru | Chinese | Royal Co 19 | Royal Co 19 | Egg Fried Rice (Large) | No unsupported food-specific claim detected. |
| R020 | Mumbai | Biryani | Green House 20 | Green House 20 | Hyderabadi Chicken Biryani | No unsupported food-specific claim detected. |
| R021 | Delhi | Street Food | Dosa Cafe 21 | Gully Bites | Pav Bhaji (Regular) | Original name suggests dosa; no matching menu item. Alias reflects declared cuisine and menu. |
| R022 | Hyderabad | Seafood | Tiffin Express 22 | The Coastal Table | Veg Thali (Coastal) (Combo) | Original name suggests tiffin; no matching menu item. Alias reflects declared cuisine and menu. |
| R023 | Pune | Desserts | Chaat Point 23 | Sugar & Spoon | Gulab Jamun (Regular) | Original name suggests chaat; no matching menu item. Alias reflects declared cuisine and menu. |
| R024 | Chennai | Seafood | Urban Darbar 24 | Urban Darbar 24 | Crab Masala | No unsupported food-specific claim detected. |
| R025 | Bengaluru | North Indian | Dosa Co 25 | Masala Courtyard | Aloo Paratha (Combo) | Original name suggests dosa; no matching menu item. Alias reflects declared cuisine and menu. |
| R026 | Mumbai | South Indian | Urban Co 26 | Urban Co 26 | Masala Dosa (Combo) | No unsupported food-specific claim detected. |
| R027 | Delhi | Chinese | Sweet House 27 | Wok Stories | Veg Manchurian (Large) | Original name suggests dessert; no matching menu item. Alias reflects declared cuisine and menu. |
| R028 | Hyderabad | Biryani | Urban Express 28 | Urban Express 28 | Hyderabadi Chicken Biryani (Combo) | No unsupported food-specific claim detected. |
| R029 | Pune | South Indian | Tadka Junction 29 | Tadka Junction 29 | Rava Upma | No unsupported food-specific claim detected. |
| R030 | Chennai | Healthy | Green Express 30 | Green Express 30 | Millet Khichdi (Regular) | No unsupported food-specific claim detected. |
| R031 | Bengaluru | Desserts | Biryani Express 31 | The Dessert Room | Rasmalai (Large) | Original name suggests biryani; no matching menu item. Alias reflects declared cuisine and menu. |
| R032 | Mumbai | Seafood | Dosa Point 32 | The Coastal Table | Crab Masala (Special) | Original name suggests dosa; no matching menu item. Alias reflects declared cuisine and menu. |
| R033 | Delhi | North Indian | Tadka Express 33 | Tadka Express 33 | Dal Makhani | No unsupported food-specific claim detected. |
| R034 | Hyderabad | South Indian | Chaat Darbar 34 | The Dosa House | Chettinad Chicken (Large) | Original name suggests chaat; no matching menu item. Alias reflects declared cuisine and menu. |
| R035 | Pune | Chinese | Dosa Point 35 | Wok Stories | Chilli Paneer (Regular) | Original name suggests dosa; no matching menu item. Alias reflects declared cuisine and menu. |
| R036 | Chennai | Biryani | Sweet Kitchen 36 | Dum & Rice | Hyderabadi Chicken Biryani (Combo) | Original name suggests dessert; no matching menu item. Alias reflects declared cuisine and menu. |
| R037 | Bengaluru | Street Food | Urban Co 37 | Urban Co 37 | Chicken Kathi Roll (Combo) | No unsupported food-specific claim detected. |
| R038 | Mumbai | Healthy | Dosa Point 38 | Grain & Greens | Paneer Tikka Salad (Combo) | Original name suggests dosa; no matching menu item. Alias reflects declared cuisine and menu. |
| R039 | Delhi | Desserts | Sweet Kitchen 39 | Sweet Kitchen 39 | Rasmalai (Large) | No unsupported food-specific claim detected. |
| R040 | Hyderabad | Seafood | Sweet Express 40 | Coast & Curry | Fish Fry (Combo) | Original name suggests dessert; no matching menu item. Alias reflects declared cuisine and menu. |
| R041 | Pune | North Indian | Dosa House 41 | Masala Courtyard | Jeera Rice | Original name suggests dosa; no matching menu item. Alias reflects declared cuisine and menu. |
| R042 | Chennai | South Indian | Biryani Co 42 | The Dosa House | Rava Upma | Original name suggests biryani; no matching menu item. Alias reflects declared cuisine and menu. |
| R043 | Bengaluru | North Indian | Grill Co 43 | Desi Handi | Dal Makhani | Original name suggests grilled food; no matching menu item. Alias reflects declared cuisine and menu. |
| R044 | Mumbai | Biryani | Chaat Corner 44 | Dum & Rice | Veg Dum Biryani (Combo) | Original name suggests chaat; no matching menu item. Alias reflects declared cuisine and menu. |
| R045 | Delhi | Street Food | Chaat Corner 45 | Chaat Corner 45 | Chicken Kathi Roll | No unsupported food-specific claim detected. |
| R046 | Hyderabad | Healthy | Royal Kitchen 46 | Royal Kitchen 46 | Paneer Tikka Salad | No unsupported food-specific claim detected. |
| R047 | Pune | Desserts | Coastal Point 47 | Coastal Point 47 | Gulab Jamun (Large) | No unsupported food-specific claim detected. |
| R048 | Chennai | Seafood | Chaat House 48 | The Coastal Table | Prawn Curry (Combo) | Original name suggests chaat; no matching menu item. Alias reflects declared cuisine and menu. |
| R049 | Bengaluru | North Indian | Chaat House 49 | The Curry Kitchen | Kadai Paneer (Combo) | Original name suggests chaat; no matching menu item. Alias reflects declared cuisine and menu. |
| R050 | Mumbai | Street Food | Spice Point 50 | Spice Point 50 | Dabeli | No unsupported food-specific claim detected. |
| R051 | Delhi | Chinese | Dosa Junction 51 | The Noodle House | Kung Pao Chicken (Regular) | Original name suggests dosa; no matching menu item. Alias reflects declared cuisine and menu. |
| R052 | Hyderabad | Biryani | Urban Junction 52 | Urban Junction 52 | Mutton Biryani | No unsupported food-specific claim detected. |
| R053 | Pune | Street Food | Dosa Cafe 53 | Gully Bites | Chicken Kathi Roll | Original name suggests dosa; no matching menu item. Alias reflects declared cuisine and menu. |
| R054 | Chennai | Healthy | Tiffin Corner 54 | Millet Kitchen | Sprouts Chaat (Combo) | Original name suggests tiffin; no matching menu item. Alias reflects declared cuisine and menu. |
| R055 | Bengaluru | Desserts | Desi Cafe 55 | Desi Cafe 55 | Fruit Custard | No unsupported food-specific claim detected. |
| R056 | Mumbai | Seafood | Tadka Cafe 56 | Tadka Cafe 56 | Crab Masala (Large) | No unsupported food-specific claim detected. |
| R057 | Delhi | Healthy | Tadka Co 57 | Tadka Co 57 | Millet Khichdi (Special) | No unsupported food-specific claim detected. |
| R058 | Hyderabad | South Indian | Dosa Darbar 58 | Dosa Darbar 58 | Idli Sambar (Large) | No unsupported food-specific claim detected. |
| R059 | Pune | Chinese | Grill Cafe 59 | The Noodle House | Schezwan Fried Rice (Combo) | Original name suggests grilled food; no matching menu item. Alias reflects declared cuisine and menu. |
| R060 | Chennai | Biryani | Masala House 60 | Masala House 60 | Paneer Biryani (Regular) | No unsupported food-specific claim detected. |
| R061 | Bengaluru | Street Food | Royal Darbar 61 | Royal Darbar 61 | Pav Bhaji (Large) | No unsupported food-specific claim detected. |
| R062 | Mumbai | Healthy | Dragon Point 62 | Dragon Point 62 | Millet Khichdi (Combo) | No unsupported food-specific claim detected. |
| R063 | Delhi | Desserts | Tiffin Darbar 63 | Sugar & Spoon | Chocolate Brownie (Special) | Original name suggests tiffin; no matching menu item. Alias reflects declared cuisine and menu. |
| R064 | Hyderabad | South Indian | Spice House 64 | Spice House 64 | Masala Dosa (Regular) | No unsupported food-specific claim detected. |
| R065 | Pune | North Indian | Desi Darbar 65 | Desi Darbar 65 | Jeera Rice (Combo) | No unsupported food-specific claim detected. |
| R066 | Chennai | South Indian | Dragon Hub 66 | Dragon Hub 66 | Mysore Masala Dosa (Large) | No unsupported food-specific claim detected. |
| R067 | Bengaluru | Chinese | Dragon Hub 67 | Dragon Hub 67 | Egg Fried Rice | No unsupported food-specific claim detected. |
| R068 | Mumbai | Biryani | Masala Cafe 68 | Masala Cafe 68 | Veg Dum Biryani | No unsupported food-specific claim detected. |
| R069 | Delhi | Street Food | Dragon Kitchen 69 | Dragon Kitchen 69 | Pani Puri | No unsupported food-specific claim detected. |
| R070 | Hyderabad | Healthy | Biryani Hub 70 | Grain & Greens | Grilled Chicken Bowl (Large) | Original name suggests biryani; no matching menu item. Alias reflects declared cuisine and menu. |
| R071 | Pune | South Indian | Tiffin Cafe 71 | Tiffin Cafe 71 | Chettinad Chicken (Special) | No unsupported food-specific claim detected. |
| R072 | Chennai | Seafood | Biryani Cafe 72 | Coast & Curry | Crab Masala | Original name suggests biryani; no matching menu item. Alias reflects declared cuisine and menu. |
| R073 | Bengaluru | North Indian | Tadka Cafe 73 | Tadka Cafe 73 | Rogan Josh | No unsupported food-specific claim detected. |
| R074 | Mumbai | South Indian | Desi Kitchen 74 | Desi Kitchen 74 | Chettinad Chicken (Combo) | No unsupported food-specific claim detected. |
| R075 | Delhi | Chinese | Coastal Corner 75 | Coastal Corner 75 | Chilli Paneer | No unsupported food-specific claim detected. |
| R076 | Hyderabad | Biryani | Tiffin Express 76 | Dum & Rice | Hyderabadi Chicken Biryani (Combo) | Original name suggests tiffin; no matching menu item. Alias reflects declared cuisine and menu. |
| R077 | Pune | Street Food | Green Cafe 77 | Green Cafe 77 | Dabeli (Special) | No unsupported food-specific claim detected. |
| R078 | Chennai | North Indian | Tadka Junction 78 | Tadka Junction 78 | Paneer Butter Masala | No unsupported food-specific claim detected. |
| R079 | Bengaluru | Desserts | Spice Kitchen 79 | Spice Kitchen 79 | Chocolate Brownie | No unsupported food-specific claim detected. |
| R080 | Mumbai | Seafood | Sweet Point 80 | Coast & Curry | Prawn Curry (Regular) | Original name suggests dessert; no matching menu item. Alias reflects declared cuisine and menu. |
| R081 | Delhi | North Indian | Sweet Kitchen 81 | Masala Courtyard | Kadai Paneer | Original name suggests dessert; no matching menu item. Alias reflects declared cuisine and menu. |
| R082 | Hyderabad | South Indian | Green Hub 82 | Green Hub 82 | Lemon Rice (Combo) | No unsupported food-specific claim detected. |
| R083 | Pune | Chinese | Dragon Point 83 | Dragon Point 83 | Veg Manchurian (Combo) | No unsupported food-specific claim detected. |
| R084 | Chennai | Biryani | Tadka Point 84 | Tadka Point 84 | Mutton Biryani (Regular) | No unsupported food-specific claim detected. |
| R085 | Bengaluru | South Indian | Sweet Corner 85 | Southern Tiffins | Medu Vada | Original name suggests dessert; no matching menu item. Alias reflects declared cuisine and menu. |
| R086 | Mumbai | Healthy | Tadka Co 86 | Tadka Co 86 | Sprouts Chaat (Special) | No unsupported food-specific claim detected. |
| R087 | Delhi | Desserts | Dosa Co 87 | The Dessert Room | Gulab Jamun (Regular) | Original name suggests dosa; no matching menu item. Alias reflects declared cuisine and menu. |
| R088 | Hyderabad | Seafood | Masala Express 88 | Masala Express 88 | Fish Fry (Combo) | No unsupported food-specific claim detected. |
| R089 | Pune | North Indian | Spice Express 89 | Spice Express 89 | Jeera Rice | No unsupported food-specific claim detected. |
| R090 | Chennai | South Indian | Tiffin Junction 90 | Tiffin Junction 90 | Medu Vada (Special) | No unsupported food-specific claim detected. |
| R091 | Bengaluru | Chinese | Sweet Junction 91 | Wok Stories | Schezwan Fried Rice | Original name suggests dessert; no matching menu item. Alias reflects declared cuisine and menu. |
| R092 | Mumbai | Chinese | Chaat Darbar 92 | Wok Stories | Veg Manchurian (Regular) | Original name suggests chaat; no matching menu item. Alias reflects declared cuisine and menu. |
| R093 | Delhi | Street Food | Biryani Express 93 | Street Spice | Pani Puri (Special) | Original name suggests biryani; no matching menu item. Alias reflects declared cuisine and menu. |
| R094 | Hyderabad | Healthy | Spice House 94 | Spice House 94 | Millet Khichdi | No unsupported food-specific claim detected. |
| R095 | Pune | Desserts | Urban Express 95 | Urban Express 95 | Chocolate Brownie | No unsupported food-specific claim detected. |
| R096 | Chennai | Seafood | Biryani Hub 96 | The Prawn Kitchen | Veg Thali (Coastal) (Large) | Original name suggests biryani; no matching menu item. Alias reflects declared cuisine and menu. |
| R097 | Bengaluru | North Indian | Dosa Junction 97 | Royal Indian Kitchen | Butter Chicken (Special) | Original name suggests dosa; no matching menu item. Alias reflects declared cuisine and menu. |
| R098 | Mumbai | South Indian | Dosa Junction 98 | Dosa Junction 98 | Masala Dosa (Large) | No unsupported food-specific claim detected. |
| R099 | Delhi | Seafood | Coastal Co 99 | Coastal Co 99 | Prawn Curry | No unsupported food-specific claim detected. |
| R100 | Hyderabad | Biryani | Masala Point 100 | Masala Point 100 | Veg Dum Biryani (Combo) | No unsupported food-specific claim detected. |
| R101 | Pune | Street Food | Dosa Darbar 101 | Street Spice | Vada Pav | Original name suggests dosa; no matching menu item. Alias reflects declared cuisine and menu. |
| R102 | Chennai | Healthy | Coastal Express 102 | Coastal Express 102 | Grilled Chicken Bowl (Combo) | No unsupported food-specific claim detected. |
| R103 | Bengaluru | Desserts | Green Cafe 103 | Green Cafe 103 | Rasmalai (Large) | No unsupported food-specific claim detected. |
| R104 | Mumbai | Seafood | Chaat Express 104 | The Prawn Kitchen | Crab Masala (Combo) | Original name suggests chaat; no matching menu item. Alias reflects declared cuisine and menu. |
| R105 | Delhi | North Indian | Spice Junction 105 | Spice Junction 105 | Jeera Rice (Large) | No unsupported food-specific claim detected. |
| R106 | Hyderabad | Healthy | Tadka House 106 | Tadka House 106 | Quinoa Salad | No unsupported food-specific claim detected. |
| R107 | Pune | Chinese | Masala Express 107 | Masala Express 107 | Kung Pao Chicken (Special) | No unsupported food-specific claim detected. |
| R108 | Chennai | Biryani | Grill Darbar 108 | Biryani Darbar | Egg Biryani (Regular) | Original name suggests grilled food; no matching menu item. Alias reflects declared cuisine and menu. |
| R109 | Bengaluru | Street Food | Urban Junction 109 | Urban Junction 109 | Dabeli (Large) | No unsupported food-specific claim detected. |
| R110 | Mumbai | Healthy | Urban Darbar 110 | Urban Darbar 110 | Paneer Tikka Salad | No unsupported food-specific claim detected. |
| R111 | Delhi | Desserts | Sweet Co 111 | Sweet Co 111 | Gulab Jamun (Combo) | No unsupported food-specific claim detected. |
| R112 | Hyderabad | Seafood | Coastal Corner 112 | Coastal Corner 112 | Prawn Curry (Combo) | No unsupported food-specific claim detected. |
| R113 | Pune | North Indian | Coastal Kitchen 113 | Coastal Kitchen 113 | Aloo Paratha (Large) | No unsupported food-specific claim detected. |
| R114 | Chennai | South Indian | Coastal Point 114 | Coastal Point 114 | Lemon Rice | No unsupported food-specific claim detected. |
| R115 | Bengaluru | Chinese | Urban Point 115 | Urban Point 115 | Veg Hakka Noodles (Combo) | No unsupported food-specific claim detected. |
| R116 | Mumbai | Biryani | Tiffin Co 116 | Biryani Darbar | Veg Dum Biryani (Combo) | Original name suggests tiffin; no matching menu item. Alias reflects declared cuisine and menu. |
| R117 | Delhi | Street Food | Dragon Corner 117 | Dragon Corner 117 | Pani Puri | No unsupported food-specific claim detected. |
| R118 | Hyderabad | Healthy | Biryani Corner 118 | Millet Kitchen | Grilled Chicken Bowl (Regular) | Original name suggests biryani; no matching menu item. Alias reflects declared cuisine and menu. |
| R119 | Pune | Desserts | Urban Kitchen 119 | Urban Kitchen 119 | Chocolate Brownie (Regular) | No unsupported food-specific claim detected. |
| R120 | Chennai | Chinese | Urban Point 120 | Urban Point 120 | Veg Hakka Noodles | No unsupported food-specific claim detected. |
