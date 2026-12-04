# Requirements: live arm page redesign (EARS)

Design reference: `mock.html` (approved). Pictures there are placeholders.

1. One site, two pages
   1.1 The shared top bar on `index.html` and `arm.html` shall show the Show It Once wordmark, the tabs "Demo" and "Live arm", and STOP on the right.
   1.2 The tab for the page being shown shall carry `aria-current="page"`; the other tab shall not.
   1.3 The top bar shall stay sticky and above all content, including the camera picture and the camera setup dialog.
   1.4 Everything the main page did before shall keep working.
2. Layout
   2.1 The arm page shall have a left column (hero, result card, then "Teach a job" and "Checks" side by side) and a right column (Jobs, the green "Press Space" hint, collapsed Settings).
   2.2 While the viewport is narrow, the columns shall stack into one.
3. Nothing jumps
   3.1 The hero, the result card slot, the camera setup picture and each message line shall keep a fixed size, whatever their text or content.
4. Hero camera
   4.1 When the camera answers, the hero shall show the latest snapshot with the start and drop-off boxes drawn on it, a "LIVE CAMERA" chip and the arm state chip (for example "Ready · checked 23:58").
   4.2 While the page is idle, the hero shall refresh the snapshot every 3 seconds.
   4.3 While teaching or running, the hero shall not request a snapshot.
   4.4 If the camera is not available, the hero shall show a plain dark panel with "I can't see the camera." in the same size.
5. Result card
   5.1 When a run starts, the page shall take a snapshot just before it; when the run ends, one just after.
   5.2 The done card shall show the start-spot crop of the first snapshot as "Before" and the drop-off crop of the second as "After", with the done text, the green check line, "1 press" and Close.
   5.3 The "didn't finish" card shall keep its choices and STOP and show the same two pictures.
   5.4 The crops shall be made in the page from the box fractions.
   5.5 If STOP is pressed while the "before" snapshot is being taken, the run shall not start.
6. Job thumbnails
   6.1 When a job is saved, the page shall store a JPEG data URL of its start spot, under 20 KB, in the optional skill field `thumb`.
   6.2 A job without `thumb` shall show a plain tile.
   6.3 The Jobs list shall show the thumbnail, the name, the "ARM" tag and, when its check failed, the "Needs a fix" tag.
7. Mark the spots
   7.1 "Mark the spots" shall open the existing camera setup (boxes, New picture, Save) in a dialog with fixed sizes.
   7.2 The dialog shall keep the keyboard way to set boxes and shall be closable without a mouse.
8. Accessibility
   8.1 Space and Escape shall work on the new layout: the lit job and the result card choices scan, STOP works everywhere.
   8.2 Page messages shall go through one live region.
   8.3 Pictures shall have alt text: "Camera view of the table", "Start spot before the run", "Drop-off spot after the run".
   8.4 Text shall have AAA contrast and targets shall be at least 48 px.
   8.5 Where `prefers-reduced-motion: reduce` applies, the LIVE pulse shall be off.
9. Safety
   9.1 The arm service's motion code and caps shall not change; tests use the fake arm only.
