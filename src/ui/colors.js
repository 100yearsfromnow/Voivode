// Colour helper shared by every screen.
// Interface colours come from src/data/palette.json, written like '#8C1C1C'.
// Phaser shapes want the number form 0x8C1C1C instead, so this turns one into the other.
import Phaser from 'phaser';

// Turns '#8C1C1C' into 0x8C1C1C, the number form Phaser shapes want.
export const toNumber = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;
