import p5 from "p5";
import P5SVGExtension from "p5.js-svg";

P5SVGExtension(p5);

/**
 * The shapes stamp: a small grid of random forms in one palette. Hands the SVG
 * to `onDraw`, once now and once for every call of the function it returns.
 * p5 is about 1 MB, so load this file on demand.
 */
export function shapesStamp(onDraw: (svg: string) => void) {
    let redraw = () => {};

    const sketch = (p: any) => {
        const CANVAS_WIDTH = 132;
        const CANVAS_HEIGHT = 132;
        const MIN_CELLS = 1;
        const MAX_CELLS = 3;

        const CANVAS_COLOR = "#fff";

        let p5canvas: any;
        let numCells: number;
        let cellSize: number;
        let shapeDrawingFunctions: Array<
            (x: number, y: number, size: number) => void
        > = [];
        let currentPalette: string[] | undefined;

        const paperStyles = getComputedStyle(document.body);
        const paperPalette = [
            paperStyles.getPropertyValue("--color-paper").trim(),
            paperStyles.getPropertyValue("--color-surface").trim(),
            paperStyles.getPropertyValue("--color-inset").trim(),
        ];

        const colorPalettes: string[][] = [
            paperPalette, // The same quiet tones used by the site's paper UI
            ["#FF6B6B", "#FFD93D", "#6BCB77", "#4D96FF"], // Bright & Playful
            ["#2C3E50", "#E74C3C", "#ECF0F1", "#3498DB", "#2ECC71"], // Modern Flat
            ["#A8DADC", "#457B9D", "#1D3557", "#F1FAEE", "#E63946"], // Oceanic
            ["#264653", "#2A9D8F", "#E9C46A", "#F4A261", "#E76F51"], // Earthy & Warm
            ["#003049", "#D62828", "#F77F00", "#FCBF49", "#EAE2B7"], // Retro
            ["#333333", "#666666", "#999999", "#CCCCCC", "#EEEEEE"], // Grayscale
            ["#E63946", "#F1FAEE", "#A8DADC", "#457B9D", "#1D3557"], // Vibrant Red/Blue (variation of Oceanic)
            ["#D90429", "#EF233C", "#EDF2F4", "#8D99AE", "#2B2D42"], // Strong Reds & Grays
            ["#007F5F", "#2B9348", "#55A630", "#80B918", "#AACC00"], // Shades of Green
            ["#023E8A", "#0077B6", "#0096C7", "#00B4D8", "#48CAE4"], // Shades of Blue
            ["#6A0572", "#A6036F", "#D0006F", "#FF006E", "#FFB703"], // Shades of Purple/Blue/Orange
            ["#FF9A8B", "#FF6F61", "#6A0572", "#D0006F", "#FFB703"], // Pink/Red/Orange
            ["#ACB0D4", "#6F6FF1", "#F38556", "#03017F", "#45519D"], // Purple/Blue/Orange
            ["#5F45B2", "#9467C6", "#C888D9", "#FEACEE", "#428FFB"], // Pastel Purple/Blue
        ];

        const getRandomColorFromPalette = (): string => {
            if (currentPalette && currentPalette.length > 0) {
                return p.random(currentPalette);
            }
            return (
                "#" +
                Math.floor(Math.random() * 16777215)
                    .toString(16)
                    .padStart(6, "0")
            );
        };

        const selectNewPalette = () => {
            currentPalette = p.random(colorPalettes);
        };

        const generateGridParameters = () => {
            numCells = p.floor(p.random(MIN_CELLS, MAX_CELLS + 1));
            cellSize = CANVAS_WIDTH / numCells;
        };

        const initializeShapeFunctions = (): void => {
            shapeDrawingFunctions = [
                (x: number, y: number, size: number) => {
                    p.rect(x, y, size, size);
                },
                (x: number, y: number, size: number) => {
                    p.ellipse(x + size / 2, y + size / 2, size, size);
                },
                (x: number, y: number, size: number) => {
                    p.triangle(x, y, x + size, y, x, y + size);
                },
                (x: number, y: number, size: number) => {
                    p.triangle(x + size, y + size, x, y + size, x + size, y);
                },
                (x: number, y: number, size: number) => {
                    p.triangle(x, y, x + size, y, x + size, y + size);
                },
                (x: number, y: number, size: number) => {
                    p.triangle(x, y + size, x + size, y + size, x, y);
                },
                (x: number, y: number, size: number) => {
                    p.arc(
                        x + size / 2,
                        y + size / 2,
                        size,
                        size,
                        p.PI,
                        p.TWO_PI,
                        p.PIE,
                    );
                },
                (x: number, y: number, size: number) => {
                    p.arc(
                        x + size / 2,
                        y + size / 2,
                        size,
                        size,
                        0,
                        p.PI,
                        p.PIE,
                    );
                },
                (x: number, y: number, size: number) => {
                    p.arc(
                        x + size / 2,
                        y + size / 2,
                        size,
                        size,
                        p.HALF_PI,
                        p.PI + p.HALF_PI,
                        p.PIE,
                    );
                },
                (x: number, y: number, size: number) => {
                    p.arc(
                        x + size / 2,
                        y + size / 2,
                        size,
                        size,
                        p.PI + p.HALF_PI,
                        p.HALF_PI,
                        p.PIE,
                    );
                },
                (x: number, y: number, size: number) => {
                    p.arc(
                        x + size,
                        y + size,
                        size * 2,
                        size * 2,
                        p.PI,
                        p.PI + p.HALF_PI,
                        p.PIE,
                    );
                },
                (x: number, y: number, size: number) => {
                    p.arc(
                        x,
                        y + size,
                        size * 2,
                        size * 2,
                        p.PI + p.HALF_PI,
                        p.TWO_PI,
                        p.PIE,
                    );
                },
                (x: number, y: number, size: number) => {
                    p.arc(
                        x + size,
                        y,
                        size * 2,
                        size * 2,
                        p.HALF_PI,
                        p.PI,
                        p.PIE,
                    );
                },
                (x: number, y: number, size: number) => {
                    p.arc(x, y, size * 2, size * 2, 0, p.HALF_PI, p.PIE);
                },
                (x: number, y: number, size: number) => {
                    p.beginShape();
                    p.vertex(x, y);
                    p.quadraticVertex(x, y + size, x + size, y + size);
                    p.quadraticVertex(x + size, y, x, y);
                    p.endShape(p.CLOSE);
                },
                (x: number, y: number, size: number) => {
                    p.beginShape();
                    p.vertex(x + size, y);
                    p.quadraticVertex(x, y, x, y + size);
                    p.quadraticVertex(x + size, y + size, x + size, y);
                    p.endShape(p.CLOSE);
                },
                (x: number, y: number, size: number) => {
                    const centerX = x + size / 2;
                    const centerY = y + size / 2;

                    p.fill(getRandomColorFromPalette());
                    p.triangle(x, y, x + size, y, centerX, centerY);

                    p.fill(getRandomColorFromPalette());
                    p.triangle(
                        x + size,
                        y,
                        x + size,
                        y + size,
                        centerX,
                        centerY,
                    );

                    p.fill(getRandomColorFromPalette());
                    p.triangle(
                        x + size,
                        y + size,
                        x,
                        y + size,
                        centerX,
                        centerY,
                    );

                    p.fill(getRandomColorFromPalette());
                    p.triangle(x, y + size, x, y, centerX, centerY);
                },
                (x: number, y: number, size: number) => {
                    const centerX = x + size / 2;
                    const centerY = y + size / 2;
                    const outerDiameter = size;
                    const innerDiameter = size * 0.6;

                    p.fill(getRandomColorFromPalette());
                    p.ellipse(centerX, centerY, outerDiameter, outerDiameter);

                    p.fill(getRandomColorFromPalette());
                    p.ellipse(centerX, centerY, innerDiameter, innerDiameter);
                },
            ];
        };

        p.setup = () => {
            const renderer = (p5 as any).SVG || (p as any).SVG;
            p5canvas = p.createCanvas(
                CANVAS_WIDTH,
                CANVAS_HEIGHT,
                renderer || undefined,
            );

            // Off the page: p5 sets a fixed size on it. Only the drawing is used.
            p5canvas.parent(document.createElement("div"));

            p.noStroke();
            p.noLoop();

            initializeShapeFunctions();
            selectNewPalette();
            generateGridParameters();
        };

        p.draw = () => {
            p.background(CANVAS_COLOR);

            for (let i = 0; i < numCells; i++) {
                for (let j = 0; j < numCells; j++) {
                    const cellX = i * cellSize;
                    const cellY = j * cellSize;

                    p.fill(getRandomColorFromPalette());
                    p.rect(cellX, cellY, cellSize, cellSize);

                    p.fill(getRandomColorFromPalette());

                    if (
                        shapeDrawingFunctions &&
                        shapeDrawingFunctions.length > 0
                    ) {
                        const drawRandomShape = p.random(shapeDrawingFunctions);
                        drawRandomShape(cellX, cellY, cellSize);
                    }
                }
            }
            onDraw(p5canvas.svg.outerHTML);
        };

        redraw = () => {
            selectNewPalette();
            generateGridParameters();
            p.redraw();
        };
    };

    new p5(sketch);

    return () => redraw();
}
