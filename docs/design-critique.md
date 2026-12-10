# Design critique log

The self-critique loop from `DESIGN.md` section 12. After each screen is built: take a screenshot,
critique it as a senior product designer at Apple would, list the top three visual issues, fix
them, then move on. One heading per screen; newest pass last.

## Landing page (`/`)

Pass 1 (1440 and 375 wide):

1. **The hero illustration had no presence.** It sat small in its column with empty space above it,
   the glow was barely visible and the baseline cluster was too dim to read, so the one picture the
   product is about (a faded cluster, a bright spread) was not being told.
   *Fix:* cropped the drawing to its content so it renders about 30% larger, strengthened the halo on
   high-novelty nodes, enlarged the baseline markers and their dashed boundary, and added a soft
   ocean-blue depth behind the spread (blue, not cyan: glow stays reserved for novelty).
2. **The Shark silhouettes read as flat blue blobs,** and one crossed the section border and the headline.
   *Fix:* halved their opacity, put them behind the content inside clipped full-width bands, and moved
   them to the empty strip at the foot of the hero and the top of the stages list.
3. **Lower sections felt a size too small next to the hero.**
   *Fix:* section headings go up to 44px on desktop; the stage principles are 16px in the lighter
   muted tone instead of 15px in the darkest one.

Also changed: the line under the buttons now names the connected model, so "live" is not a surprise
when the only connected lane is a small local model.
