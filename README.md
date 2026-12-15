# VSEPR

[**Open the VSEPR trainer**](https://sqhil-a.github.io/VSEPR/) · [**Drawing practice**](https://sqhil-a.github.io/VSEPR/#drawing) · [**IB HL chart**](https://sqhil-a.github.io/VSEPR/#reference)

For offline study, [download the standalone HTML file](https://github.com/sqhil-a/VSEPR/raw/refs/heads/main/docs/index.html) and open it in a browser. It includes the app, molecule renderer, icons and fonts.

![VSEPR study dashboard](docs/overview.png)

Use the same browser profile and file location each time. Progress lives in browser storage under `vsepr.study.v1`. A copy at a different address, including the development server, may have a separate history. Clearing site data removes progress.

## Studying

- Start with **Practice → Learn the basics**. The **Reference** chart shows the row for each electron geometry. Select any cell to change lone pairs while keeping the number of domains fixed.
- Choose **Mixed practice** for varied questions, or pick a cell on **Overview** for a five-question session. **Customize** lets you narrow the pool to a row or specific AXE combinations.
- **Table labelling** offers diagrams, blank cells, drag and drop, IB chart angles, ideal bond angles, randomly missing cells and a complete reconstruction. For keyboard entry, use Tab or Enter to move between cells. In drag and drop, select a name and then a cell. A name can be used more than once.
- The **Final mastery exam** grades 15 molecular shapes, five electron geometries, five sets of ideal domain angles and 18 applied questions. Results appear after both parts.
- Press **?** on the overview for keyboard controls. Drag a 3D molecule to rotate it or focus it and use the arrow keys.

## Drawing practice

Open [**Diagram drawing**](https://sqhil-a.github.io/VSEPR/#drawing) or select **Draw** in a reference cell. **Wedge lesson** lets you trace both edges of a solid wedge, close it and shade it. For a dashed wedge, draw parallel crossbars that get longer as you move out from E. Tilt the page to see the bond from the side.

- **Guided** starts with a tetrahedron and teaches one site at a time. Guided work counts as assisted practice.
- **Repair** leaves one site empty and changes another stroke or endpoint. Choose a stroke to change just the line or wedge, or choose Atom or Lone pair to change just the endpoint. To replace both, select both before tapping the mark.
- **From memory** starts with a blank pad. It checks directions, wedge types and the placement of atoms and lone pairs against the supplied chart. You can rotate or mirror a drawing, reverse the viewing side, or choose equivalent lone-pair sites. Five-domain lone pairs must be equatorial. Six-domain lone pairs must form as many opposite pairs as possible. The grader also recognizes the equatorial plane drawn flat with two axial wedges for five and six domains. It allows 18° of leeway per projected direction. This tolerance applies to the sketch on the page, separate from the molecular bond angles. Other viewing angles may produce valid drawings outside this exercise.

Drag outward from E or tap the pad. Use **1**, **2** and **3** for a line, solid wedge and dashed wedge. **X** selects an atom, **L** selects a lone pair and **E** selects the eraser. With the pad focused, aim with the arrow keys and press Space to draw or Delete to erase. Use Undo and Redo to revise strokes.

The first check sets the score. Correct any mistakes in place or revisit your first drawing alongside the chart in **Mistakes**. At the end of a guided or repair round, **Try from memory** repeats the same shapes on a blank pad.

## What the numbers mean

Each chart cell has independent review history. Accuracy is the proportion of submitted answers marked correct. Mastery also considers successful recall over time, the variety of skills used and whether an answer required help. Mastered status requires independent recall across at least three skills and two calendar days. Returning to a due item, a slow response or a past confusion takes priority in focused sessions.

The speed score is correct answers minus errors, with a minimum of zero. Records are separate for 30, 60 and 120 seconds. **Mistakes** keeps the latest miss for each distinct prompt and lets you retry it.

## Chemistry conventions

The **IB HL chart** redraws the 15 combinations from the supplied study sheet. E marks the central atom, X marks a bonded atom and two dots represent a lone pair. In AXE notation the central atom is A and E counts lone pairs.

The drawing tools follow the [IUPAC solid and hashed wedge convention](https://publications.iupac.org/publications/pac/2006/7810/7810x1897.html). The narrow end rests beside the central atom. A solid wedge projects toward the viewer and a dashed wedge projects behind the page. The supplied chart also uses directional guides to place lone pairs. These guides end in dots and do not add bonds.

**IB chart angles** asks for just the labels printed on the sheet. For example the four-domain row uses `109°`, `<109°` and `≪109°` to show increasing compression. You can type `<<` for `≪`. For the seesaw cell enter `<90, <120`. The separate **Bond angles** exercise asks for all ideal X–A–X angles, including 180° for opposite bonds.

An electron domain is one bonding region or one lone pair on the central atom. A multiple bond still occupies one region. The rotatable 3D models show ideal angles, including 109.5° for tetrahedral sites. Angles between bonded atoms can be a subset of a row’s electron-domain angles. Real molecular angles are discussed separately. AX₃E₃ and AX₂E₄ are chart predictions and are excluded from real-formula practice.

For the background theory and examples see [OpenStax Chemistry, Molecular Structure and Polarity](https://openstax.org/books/chemistry/pages/7-6-molecular-structure-and-polarity), [Chemistry LibreTexts on VSEPR structures and bond angles](https://chem.libretexts.org/Bookshelves/Inorganic_Chemistry/Introduction_to_Inorganic_Chemistry_%28Wikibook%29/01%3A_Review_of_Chemical_Bonding/1.03%3A_The_Shapes_of_Molecules_%28VSEPR_Theory%29_and_Orbital_Hybridization) and [LibreTexts on molecular geometry](https://chem.libretexts.org/Bookshelves/General_Chemistry/Book%3A_General_Chemistry%3A_Principles_Patterns_and_Applications_%28Averill%29/09%3A_Molecular_Geometry_and_Covalent_Bonding_Models/9.02%3A_VSEPR_-_Molecular_Geometry).

## Development

Use Node 22.12+ or Node 24. Run `npm ci` to restore dependencies.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite locally |
| `npm run build` | Type-check and rebuild the offline and GitHub Pages copies |
| `npm test` | Run chemistry, validation, scheduling and persistence tests |
| `npx playwright install chromium webkit` | Install browser test engines once |
| `npm run test:browser` | Run browser tests in Chromium |
| `npm run test:browser -- --browser=webkit` | Run browser tests in WebKit |

GitHub Pages serves `/docs` from `main`. After changing the source, run `npm run build` and commit the updated `docs/index.html` alongside the source changes. The same standalone build is available locally at `dist/index.html`.

The React and TypeScript source separates chemistry, question generation, validation, mastery and storage in `src/core`. The study screens are in `src/study`. The renderer in `src/ui/Molecule.tsx` projects Three.js vectors and quaternion rotations into SVG. The IB chart and drawing exercises share the page projections in `src/core/projection.ts`. The rotatable models and builder use idealized 3D coordinates from `src/core/chemistry.ts`.
