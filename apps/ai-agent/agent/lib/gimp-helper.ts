// Shape words for GIMP's own Script-Fu. Every step runs on its own, so they take the newest image
// and its active layer. An empty selection fills nothing: GIMP itself would fill the whole layer.
const SHAPES = `
(gimp-message-set-handler CONSOLE)
(define (pic) (let ((l (gimp-image-list))) (if (= 0 (car l)) (error "No image yet: start with (canvas width height)") (aref (cadr l) 0))))
(define (lay) (car (gimp-image-get-active-drawable (pic))))
(define (shown) (gimp-selection-none (pic)) (gimp-displays-flush))
(define (fill c) (gimp-context-set-foreground c) (if (= 0 (car (gimp-selection-is-empty (pic)))) (gimp-edit-fill (lay) FILL-FOREGROUND)) (shown))
(define (add-layer i name) (let ((l (car (gimp-layer-new i (car (gimp-image-width i)) (car (gimp-image-height i)) RGBA-IMAGE name 100 LAYER-MODE-NORMAL)))) (gimp-image-insert-layer i l 0 0) (gimp-drawable-fill l FILL-TRANSPARENT) l))
(define (layer name) (add-layer (pic) name) (shown))
(define (canvas w h) (let* ((i (car (gimp-image-new w h RGB))) (l (add-layer i "Background"))) (gimp-drawable-fill l FILL-WHITE) (gimp-display-new i) (gimp-displays-flush)))
(define (rect c x y w h) (gimp-image-select-rectangle (pic) CHANNEL-OP-REPLACE x y w h) (fill c))
(define (ellipse c x y w h) (gimp-image-select-ellipse (pic) CHANNEL-OP-REPLACE x y w h) (fill c))
(define (poly c . p) (gimp-image-select-polygon (pic) CHANNEL-OP-REPLACE (length p) (list->vector p)) (fill c))
(define (gradient c1 c2 x y w h) (gimp-image-select-rectangle (pic) CHANNEL-OP-REPLACE x y w h) (gimp-context-set-foreground c1) (gimp-context-set-background c2) (gimp-context-set-gradient-fg-bg-rgb) (gimp-drawable-edit-gradient-fill (lay) GRADIENT-LINEAR 0 FALSE 1 0 TRUE x y x (+ y h)) (shown))
(define (line c size . p) (gimp-context-set-foreground c) (gimp-context-set-brush "2. Hardness 100") (gimp-context-set-brush-size size) (gimp-paintbrush-default (lay) (length p) (list->vector p)) (shown))
(define (text c size x y s) (gimp-context-set-foreground c) (gimp-floating-sel-anchor (car (gimp-text-fontname (pic) (lay) x y s 0 TRUE size PIXELS "Sans"))) (shown))
(define (save-png path) (let* ((d (car (gimp-image-duplicate (pic)))) (l (car (gimp-image-merge-visible-layers d CLIP-TO-IMAGE)))) (file-png-save RUN-NONINTERACTIVE d l path path 0 9 0 0 0 0 0) (gimp-image-delete d)))
`;

export const DRAW_HELP =
	'For draw: Script-Fu run in the open GIMP window. Ready words (colours are \'(r g b), pixels from the top left): (canvas w h) new image, (layer "Name") new layer on top, (rect c x y w h), (ellipse c x y w h), (poly c x1 y1 x2 y2 x3 y3 …), (gradient c-top c-bottom x y w h), (line c width x1 y1 x2 y2 …), (text c size x y "words"), (save-png "~/picture.png"). Any other Script-Fu works too; (pic) is the image, (lay) the active layer. Variables don\'t last between steps.';

// Python behind draw. The script goes to the GIMP that is already open, so the picture grows in the
// window the user watches (`gimp -b` would too, but jumps to its first tab). A file brings the answer.
export const GIMP = `
def gimp_window():
    return top([w for w in windows() if "gimp" in w.get("app_name", "").lower()])

def draw(script):
    if not gimp_window():
        opened(lambda: launch("gimp"), 20) or sys.exit("GIMP did not open. Try again.")
        time.sleep(3)  # it takes scripts a moment after its window shows
    show(gimp_window())
    src, out = (os.path.expanduser("~/.hexlop-draw" + e) for e in (".scm", ".out"))
    open(src, "w").write(${JSON.stringify(SHAPES)} + script.replace('"~/', '"' + os.path.expanduser("~") + "/"))
    open(out, "w").close()
    subprocess.run(["gdbus", "call", "--session", "--dest", "org.gimp.GIMP.UI", "--object-path", "/org/gimp/GIMP/UI",
        "--method", "org.gimp.GIMP.UI.BatchRun", "plug-in-script-fu-eval", '(let ((p (open-output-file "%s"))) (set! *error-hook* (lambda x (write x p) (apply throw x))) '
        '(catch (display " FAILED" p) (load "%s") (display "OK" p)) (close-output-port p))' % (out, src)], capture_output=True, timeout=30)
    said = ""
    for _ in range(300):
        said = open(out).read()
        if said.endswith(("OK", "FAILED")):
            break
        time.sleep(0.2)
    w = gimp_window()
    if "(canvas " in script:
        if w["bounds"]["x"] > 10:
            keys(w, "alt", "F10")  # the desktop's maximize key; pressed again it would shrink back
            time.sleep(0.5)
        keys(w, "ctrl", "shift", "j")  # fit the picture in the window
    if said == "OK":
        # Counted here because a rule in the instructions alone didn't stop a picture at 30 steps.
        n = 1 if "(canvas " in script else load().get("drawn", 0) + 1
        save({**load(), "drawn": n})
        print("Drawn in GIMP, in front of the user. Step %d of about 8. %s" % (n, "Next: one whole part with all its details in one step, without long planning."
            if n < 7 else "Finish now: save-png, look once with view_file, share_file, reply. Go on only if the user asked for more."))
    else:
        sys.exit("GIMP stopped at an error; what came before it is drawn. " + (said or "No answer: a GIMP dialog may be open (read shows it, close closes it)."))
`;
