// A tiny hand-made pixel font, so text is perfectly sharp (no blurry edges).
// Each letter is 5 pixels wide and 7 tall. '#' is a filled pixel, '.' is empty.
// To add a letter, copy one below and draw it with # and dots.

const GLYPHS = {
    A: [ '.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#' ],
    B: [ '####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.' ],
    C: [ '.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.' ],
    D: [ '####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.' ],
    E: [ '#####', '#....', '#....', '####.', '#....', '#....', '#####' ],
    F: [ '#####', '#....', '#....', '####.', '#....', '#....', '#....' ],
    G: [ '.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####' ],
    H: [ '#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#' ],
    I: [ '.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.' ],
    J: [ '..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..' ],
    K: [ '#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#' ],
    L: [ '#....', '#....', '#....', '#....', '#....', '#....', '#####' ],
    M: [ '#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#' ],
    N: [ '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#' ],
    O: [ '.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.' ],
    P: [ '####.', '#...#', '#...#', '####.', '#....', '#....', '#....' ],
    Q: [ '.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#' ],
    R: [ '####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#' ],
    S: [ '.####', '#....', '#....', '.###.', '....#', '....#', '####.' ],
    T: [ '#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..' ],
    U: [ '#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.' ],
    V: [ '#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..' ],
    W: [ '#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.' ],
    X: [ '#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#' ],
    Y: [ '#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..' ],
    Z: [ '#####', '....#', '...#.', '..#..', '.#...', '#....', '#####' ],
    0: [ '.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.' ],
    1: [ '..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.' ],
    2: [ '.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####' ],
    3: [ '####.', '....#', '....#', '.###.', '....#', '....#', '####.' ],
    4: [ '...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.' ],
    5: [ '#####', '#....', '####.', '....#', '....#', '#...#', '.###.' ],
    6: [ '.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.' ],
    7: [ '#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...' ],
    8: [ '.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.' ],
    9: [ '.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.' ],
    '!': [ '..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..' ],
    '?': [ '.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..' ],
    '.': [ '.....', '.....', '.....', '.....', '.....', '.....', '..#..' ],
    ',': [ '.....', '.....', '.....', '.....', '.....', '..#..', '.#...' ],
    ':': [ '.....', '..#..', '.....', '.....', '.....', '..#..', '.....' ],
    '+': [ '.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....' ],
    '%': [ '##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##' ],
    '-': [ '.....', '.....', '.....', '.###.', '.....', '.....', '.....' ],
    "'": [ '..#..', '..#..', '.#...', '.....', '.....', '.....', '.....' ],
    '/': [ '....#', '....#', '...#.', '..#..', '.#...', '#....', '#....' ],
    '(': [ '...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.' ],
    ')': [ '.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...' ],
    ' ': [ '.....', '.....', '.....', '.....', '.....', '.....', '.....' ]
};

const LETTER_WIDTH = 5;
const LETTER_HEIGHT = 7;
const GAP = 1; // empty pixels between letters

// Draws `text` as a sharp pixel image and adds it to the scene.
//   scene: the Phaser scene to draw in
//   x, y:  the centre of the text
//   text:  what to write (letters are made UPPERCASE)
//   color: a colour like '#F2B84B'
//   size:  how big each font pixel is (1 = tiny, 4 = big). Use whole numbers only.
// Returns the Image, so you can move it, hide it or tween it like any other object.
export function addPixelText (scene, x, y, text, color, size = 1)
{
    const letters = text.toUpperCase().split('');
    const key = `pixeltext:${text}:${color}`;

    // Only draw each text+colour once; after that we reuse the saved picture.
    if (!scene.textures.exists(key))
    {
        const width = letters.length * (LETTER_WIDTH + GAP) - GAP;
        const texture = scene.textures.createCanvas(key, width, LETTER_HEIGHT);
        const ctx = texture.getContext();

        ctx.fillStyle = color;

        letters.forEach((letter, index) =>
        {
            const glyph = GLYPHS[letter] ?? GLYPHS['?'];
            const left = index * (LETTER_WIDTH + GAP);

            glyph.forEach((row, rowIndex) =>
            {
                for (let col = 0; col < LETTER_WIDTH; col++)
                {
                    if (row[col] === '#')
                    {
                        ctx.fillRect(left + col, rowIndex, 1, 1);
                    }
                }
            });
        });

        // Send the finished drawing to the graphics card.
        texture.refresh();
    }

    return scene.add.image(x, y, key).setScale(size);
}

// How many letters fit across `maxWidth` screen pixels at this text size.
function lettersPerLine (maxWidth, size)
{
    return Math.floor((maxWidth / size + GAP) / (LETTER_WIDTH + GAP));
}

// Splits text into lines of whole words, so no line is longer than `maxLetters`.
function wrapWords (text, maxLetters)
{
    const lines = [];
    let line = '';

    text.split(' ').forEach((word) =>
    {
        const tryLine = line === '' ? word : line + ' ' + word;

        if (tryLine.length <= maxLetters || line === '')
        {
            line = tryLine;
        }
        else
        {
            lines.push(line);
            line = word;
        }
    });

    lines.push(line);
    return lines;
}

// Draws a longer piece of text over several lines, breaking between words.
//   x, y:     the centre of the TOP line (lines go downwards from here)
//   maxWidth: how wide the text may be, in screen pixels
// Returns a Container holding one image per line. Its height (container.height)
// tells you how much room the text took, so you can place things below it.
export function addPixelParagraph (scene, x, y, text, color, size, maxWidth)
{
    const lines = wrapWords(text, lettersPerLine(maxWidth, size));
    const lineHeight = (LETTER_HEIGHT + 3) * size;
    const container = scene.add.container(x, y);

    lines.forEach((line, index) =>
    {
        const image = addPixelText(scene, 0, index * lineHeight, line, color, size);

        image.setOrigin(0.5, 0);
        container.add(image);
    });

    // Remember the size, so the code that made the paragraph can lay things out around it.
    container.setSize(maxWidth, lines.length * lineHeight - 3 * size);

    return container;
}
