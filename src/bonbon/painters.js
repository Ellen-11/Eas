// Adapted from chat-bonbon / themes/deer-kissaten. See NOTICE.md.
const library=document.createElement("template");
library.innerHTML="<svg width=\"0\" height=\"0\" style=\"position:absolute\" aria-hidden=\"true\">\n  <defs>\n    <path id=\"snow-cheeks\" d=\"M.8-2Q4-6 12-5C18-13.5 23-10.8 24.3-.6Q24.5 10 11 11C-1 12-8 6.3.8-2Z\"/>\n    <g id=\"snow-cap\" stroke=\"var(--hem)\" stroke-width=\"1.05\">\n      <path fill=\"var(--pastel)\" d=\"M-7-6.4C-5.9-12.8-2.6-15.4 3.6-13.9Q8.4-13 10.2-7.7L.2-3.9Q-.7-6.6-2.6-8.1L-5.9-5.3Z\"/>\n      <path fill=\"var(--hem)\" stroke=\"none\" opacity=\".6\" d=\"M-4-7Q-2-11 1-11Q-2-9.2-.7-6.1L-2.6-8Z\"/>\n      <path fill=\"white\" stroke=\"none\" d=\"M3-12.6Q3.2-11 4.8-10.9Q3.2-10.6 3-9Q2.6-10.6 1.2-10.8Q2.6-11 3-12.6\"/>\n      <path fill=\"#fff\" d=\"M-1.9-3.8Q-2.4-5.7-.3-6.3Q0-7.8 2.1-7.9Q3-9.4 5-9Q6.2-10.3 8-9.6Q10-10.4 11.1-8.5C13-8 12.3-4.8 10.5-4.8Q9.4-3.6 7.7-4.2Q6.8-2.8 4.9-3Q4.2-1.6 2.6-1.7C1.1.5-2.7-.9-1.9-3.8Z\"/>\n    </g>\n    <g id=\"snow-puff\">\n      <path d=\"M-5.4-8-7.3-4\" fill=\"none\" stroke=\"var(--hem)\" stroke-width=\"1.5\"/>\n      <path fill=\"white\" stroke=\"var(--hem)\" stroke-width=\"1\" d=\"M-10.6-3.7Q-11.2-5.3-9.5-5.9Q-8.5-7.7-6.9-6.6Q-4.9-6.8-4.7-4.9Q-3-3.3-4.8-2Q-5.1-.1-7-.5Q-8.6.5-9.5-1.1Q-11.8-1.6-10.6-3.7Z\"/>\n    </g>\n    <g id=\"snow-features\">\n      <use href=\"#snow-cap\"/>\n      <path fill=\"var(--pale)\" d=\"M16.9-6.1Q20.2-10.5 21.2-4.1Q18.6-3.7 16.9-6.1Z\"/>\n      <g fill=\"#ffcad5\" opacity=\".7\">\n        <ellipse cx=\"1.9\" cy=\"4.2\" rx=\"2.45\" ry=\"1.4\"/>\n        <ellipse cx=\"16.7\" cy=\"3.4\" rx=\"2.45\" ry=\"1.45\"/>\n      </g>\n      <g fill=\"#767683\">\n        <ellipse cx=\"4.7\" cy=\"1.35\" rx=\"1.38\" ry=\"1.5\"/>\n        <ellipse cx=\"13.4\" cy=\".85\" rx=\"1.38\" ry=\"1.5\"/>\n        <path d=\"M8 2.6Q8 1.8 9 1.9T10 2.6Q9 4.4 8 2.6Z\"/>\n      </g>\n    </g>\n  </defs>\n</svg><template id=\"snow-letter\">\n  <div class=\"message\">\n    <svg class=\"portrait\" viewBox=\"-12 -21 42 42\" aria-hidden=\"true\">\n      <g fill=\"white\">\n        <circle cx=\"10\" cy=\"-15\" r=\"1.05\"/><circle cx=\"-4\" cy=\"6\" r=\".85\"/>\n        <path d=\"M-12 15Q-7 6 1 11Q7 7 13 11Q20 8 23 12Q29 11 31 15V22H-12Z\"/>\n      </g>\n      <g transform=\"translate(0 1) rotate(-5 10 0)\">\n        <use href=\"#snow-cheeks\" stroke=\"var(--edge)\" stroke-width=\"1.65\" fill=\"var(--fur)\"/>\n        <use href=\"#snow-features\"/>\n        <use href=\"#snow-puff\"/>\n      </g>\n      <g fill=\"var(--fur)\" stroke=\"var(--edge)\" stroke-width=\"1.15\">\n        <ellipse cx=\"2\" cy=\"12.3\" rx=\"4.1\" ry=\"3.25\"/>\n        <ellipse cx=\"18.2\" cy=\"11\" rx=\"4.1\" ry=\"3.25\"/>\n      </g>\n    </svg>\n    <div class=\"bubble\">\n      <svg class=\"cat\" aria-hidden=\"true\">\n        <defs>\n          <g class=\"silhouette\">\n            <path class=\"body\"/>\n            <ellipse class=\"far front\" cx=\"-.3\" cy=\"-1.75\" rx=\"5\" ry=\"6.4\"/>\n            <ellipse class=\"near front\" cx=\"-.3\" cy=\"-1.3\" rx=\"5\" ry=\"6.35\"/>\n            <ellipse class=\"far hind\" cy=\"-2.1\" rx=\"4.35\" ry=\"4.55\"/>\n            <ellipse class=\"near hind\" cy=\"-1.5\" rx=\"4.8\" ry=\"5.5\"/>\n            <use class=\"head\" href=\"#snow-cheeks\"/>\n          </g>\n        </defs>\n        <g class=\"drops\" fill=\"var(--pale)\" stroke=\"var(--pastel)\" stroke-width=\".65\">\n          <g class=\"bead\">\n            <circle r=\"2.3\"/>\n            <circle cx=\"-.65\" cy=\"-.55\" r=\".86\" fill=\"white\" stroke=\"none\"/>\n          </g>\n          <circle cx=\"-5.7\" cy=\"-4\" r=\"1.9\"/><circle cx=\"3.6\" cy=\"8\" r=\"1.05\"/>\n          <path d=\"M-5.9-5l-.6.6\" stroke=\"white\" stroke-width=\".9\"/>\n        </g>\n        <g class=\"tail\" stroke=\"var(--edge)\" stroke-width=\"1.6\" fill=\"var(--fur)\">\n          <path d=\"M-7 3C-5-4-1-9 3-5Q8 .5-3 5Z\"/>\n          <path d=\"M-.6-4Q3-5 2.4-1.5Q.8-3-.6-4\" stroke=\"none\" fill=\"var(--pale)\"/>\n        </g>\n        <!-- 先勾整圈，再用同一组形状上色，头和脚与肚皮相接处没有接缝。 -->\n        <use class=\"outline\" stroke=\"var(--edge)\" stroke-width=\"3.2\" fill=\"none\"/>\n        <use class=\"coat\" fill=\"var(--fur)\"/>\n        <g class=\"face\">\n          <use href=\"#snow-features\"/>\n          <use class=\"puff\" href=\"#snow-puff\"/>\n        </g>\n      </svg>\n      <span class=\"words\"></span>\n    </div>\n  </div>\n</template>\n<svg width=\"0\" height=\"0\" style=\"position:absolute\" aria-hidden=\"true\">\n  <defs>\n    <path id=\"grey-cheeks\" d=\"M-4 2C-4-4.7 2-7.5 9.8-7.5S24-4 24 2C25 8.7 17 11 10 11S-5 8.5-4 2Z\"/>\n    <g id=\"grey-ear\">\n      <path d=\"M-4 1C-4-2-4.4-9-2.2-9.2S3-6 5-2\" stroke=\"var(--edge)\" stroke-width=\"1.55\" fill=\"var(--silver)\"/>\n      <path d=\"M-2.4-2.4Q-2.9-7.3-1.5-6.6Q.4-5.5 1.5-3.4\" fill=\"#ffe1df\"/>\n    </g>\n    <g id=\"grey-cap\">\n      <path fill=\"var(--silver)\" d=\"M-4 2C-4-4.7 2-7.5 9.8-7.5S24-4 24 2C16 1 12-4 10-4S3 2-4 2Z\"/>\n      <path d=\"M6-7Q7-3.1 8.3-7.4M11.3-7.4Q12-3 13.8-7.2\" fill=\"var(--stripe)\"/>\n    </g>\n    <g id=\"grey-blush\">\n      <ellipse fill=\"#ffccd1\" cx=\"0\" cy=\"0\" rx=\"2.5\" ry=\"1.45\"/>\n      <path d=\"M-1.1.4l.6-.9m.9.9.6-.9\" stroke=\"#edabb1\" stroke-width=\".48\" fill=\"none\"/>\n    </g>\n    <g id=\"grey-nose\">\n      <path d=\"M-1.1 0Q-1.15-.7 0-.7T1.1 0Q0 1.75-1.1 0Z\" fill=\"var(--ink)\"/>\n    </g>\n    <path id=\"grey-glare\" d=\"M-2-.75Q.3.66 1.86.76\" fill=\"none\" stroke=\"var(--ink)\" stroke-width=\"1.5\"/>\n    <ellipse id=\"grey-eye\" rx=\"1.34\" ry=\"1.53\" fill=\"var(--ink)\"/>\n    <g id=\"grey-mug\">\n      <use href=\"#grey-cheeks\" stroke=\"var(--edge)\" stroke-width=\"1.65\" fill=\"var(--fur)\"/>\n      <use href=\"#grey-ear\" transform=\"translate(1 -3) rotate(-25)\"/>\n      <use href=\"#grey-ear\" transform=\"translate(19 -3) scale(-1 1) rotate(-25)\"/>\n      <use href=\"#grey-cap\"/>\n      <use href=\"#grey-blush\" x=\"2.7\" y=\"4.5\"/>\n      <use href=\"#grey-blush\" x=\"17.3\" y=\"4.5\"/>\n      <use href=\"#grey-glare\" x=\"5.5\" y=\"1.6\"/>\n      <use href=\"#grey-glare\" transform=\"translate(14.5 1.6) scale(-1 1)\"/>\n      <use href=\"#grey-nose\" x=\"10\" y=\"3\"/>\n      <path d=\"M8.5 5q1.5-1.45 3 0\" stroke=\"var(--ink)\" stroke-width=\".92\" fill=\"none\"/>\n    </g>\n  </defs>\n</svg><template id=\"grey-letter\">\n  <div class=\"message\">\n    <svg class=\"portrait\" viewBox=\"-10 -20 40 40\" aria-hidden=\"true\">\n      <g fill=\"white\"><circle cx=\"6\" cy=\"-14\" r=\"1.2\"/><circle cx=\"24\" cy=\"9\" r=\"1\"/>\n        <path d=\"M-10 14Q-6 8 1 11Q6 8 15 12Q23 9 30 14V21H-10Z\"/></g>\n      <use href=\"#grey-mug\" transform=\"rotate(7 10 0)\"/>\n      <g fill=\"var(--fur)\" stroke=\"var(--edge)\" stroke-width=\"1.3\">\n        <ellipse cx=\"5\" cy=\"11\" rx=\"4.1\" ry=\"3.25\"/>\n        <ellipse cx=\"13\" cy=\"11.6\" rx=\"4.1\" ry=\"3.25\"/>\n      </g>\n    </svg>\n    <div class=\"bubble\">\n      <svg class=\"cat\" aria-hidden=\"true\">\n        <defs>\n          <g class=\"silhouette\">\n            <path class=\"body\"/>\n            <ellipse class=\"far front\" cx=\"-.3\" cy=\"-1.75\" rx=\"5\" ry=\"6.4\"/>\n            <ellipse class=\"near front\" cx=\"-.3\" cy=\"-1.3\" rx=\"5\" ry=\"6.35\"/>\n            <ellipse class=\"far hind\" cy=\"-2.1\" rx=\"4.35\" ry=\"4.55\"/>\n            <ellipse class=\"near hind\" cy=\"-1.5\" rx=\"4.8\" ry=\"5.5\"/>\n            <use class=\"head\" href=\"#grey-cheeks\"/>\n          </g>\n          <path class=\"tail-line\"/>\n          <g class=\"tail\" fill=\"none\">\n            <use class=\"edge\" stroke=\"var(--edge)\" stroke-width=\"8.9\"/>\n            <use class=\"fur\" stroke=\"var(--silver)\" stroke-width=\"5.9\"/>\n            <use class=\"tufts\" stroke=\"var(--fur)\" stroke-width=\"6\" stroke-dasharray=\"3.6 3 2.5 80\" style=\"stroke-linecap:butt\"/>\n          </g>\n          <clipPath class=\"wrap\" clipPathUnits=\"userSpaceOnUse\">\n            <path class=\"under\"/>\n          </clipPath>\n        </defs>\n        <use class=\"behind\"/>\n        <use class=\"outline\" stroke=\"var(--edge)\" stroke-width=\"3.2\" fill=\"none\"/>\n        <use class=\"coat\" fill=\"var(--fur)\"/>\n        <g class=\"socks\" fill=\"var(--fur)\" stroke=\"var(--edge)\" stroke-width=\"1.24\">\n          <path d=\"M0 0C-1-5 7-5 8-1C9 4 1 4 0 0Z\"/>\n          <path d=\"M7-1C7-5 15-4 15 0S7 4 7-1Z\"/>\n        </g>\n        <use class=\"tip\"/>\n        <g class=\"face\">\n          <use class=\"left-ear\" href=\"#grey-ear\"/>\n          <use class=\"right-ear\" href=\"#grey-ear\"/>\n          <use href=\"#grey-cap\"/>\n          <g class=\"look\">\n            <use class=\"left-cheek\" href=\"#grey-blush\"/>\n            <use class=\"right-cheek\" href=\"#grey-blush\"/>\n            <use class=\"left-eye\" href=\"#grey-eye\"/>\n            <use class=\"right-eye\" href=\"#grey-eye\"/>\n            <use class=\"left-lid\" href=\"#grey-glare\" x=\"-4.6\"/>\n            <use class=\"right-lid\" href=\"#grey-glare\" transform=\"translate(4.6 0) scale(-1 1)\"/>\n            <use href=\"#grey-nose\" y=\"1.4\"/>\n            <path class=\"pout\" d=\"M-1.35 3.5Q0 2.1 1.35 3.5\" fill=\"none\" stroke=\"var(--ink)\" stroke-width=\".92\"/>\n          </g>\n        </g>\n        <g class=\"huff\" fill=\"#fff\" stroke=\"var(--edge)\" stroke-width=\".8\">\n          <path d=\"M0 0Q-4 0-4-2Q-8-2-7-5Q-6-7-4-6Q-1-7-.9-4.5Q-2-2 0 0Z\"/>\n        </g>\n        <g class=\"tap\" fill=\"none\" stroke=\"var(--edge)\" stroke-width=\"1.4\">\n          <path d=\"M0 0l-2.2-2.3M-1.1 3l-3.1.1\"/>\n        </g>\n      </svg>\n      <span class=\"words\"></span>\n    </div>\n  </div>\n</template>\n<svg width=\"0\" height=\"0\" style=\"position:absolute\" aria-hidden=\"true\">\n  <defs>\n    <radialGradient id=\"black-sun\">\n      <stop stop-color=\"#fff9b3\"/><stop offset=\".34\" stop-color=\"#ffd360\" stop-opacity=\".65\"/>\n      <stop offset=\"1\" stop-color=\"#ffbd36\" stop-opacity=\"0\"/>\n    </radialGradient>\n    <path id=\"black-sparkle\" d=\"M0-3.2Q.56-.55 2.8 0Q.63.6 0 3.2Q-.62.57-2.8 0Q-.58-.48 0-3.2\" fill=\"currentColor\"/>\n    <path id=\"black-star\" d=\"M-.86-3.95Q.03-5.45.97-3.95L2-2.18L4.16-1.8Q5.9-1.55 4.57-.12L3.14 1.34L3.32 3.38Q3.48 5.14 1.94 4.44L.04 3.57L-1.95 4.46Q-3.56 5.12-3.31 3.19L-3.08 1.35L-4.55-.09Q-5.84-1.54-4.09-1.83L-1.94-2.17Z\" fill=\"#ffda75\" stroke=\"#e5a747\" stroke-width=\".76\"/>\n    <!-- 轮廓里的碎毛跟着头动，脸上只留两粒白豆。 -->\n    <path id=\"black-head\" fill=\"var(--ink)\" d=\"M-15.07 .2Q-15.08-2.44-14.36-3.21L-15.34-3.08Q-15.21-4.1-13.55-5.15\n      Q-11-9.19-5.37-9.87L-6-10.72Q-3.06-10.38-2.49-10.98L-3.62-11.98Q-1.6-12.32-.26-10.98\n      Q1.03-12.88 3.62-12.44L2.32-11.11Q5.75-11.64 7.9-9.72Q12.62-8.25 14.35-3.5L15.31-4.27\n      Q15.79-2.67 14.91-1.57L16.46-1.91Q16.41-.1 15.16.91Q16.28 1 16.88 2.06L15.47 2.31\n      Q16.3 3.81 15.81 4.63L14.73 4Q14.72 6.12 12.56 7.65L13.8 7.83Q12.3 9.64 10.35 9.77\n      Q8.27 11.34 5.81 11.34L6.11 12.01Q3.66 11.72 2.87 11.95Q.06 12.68-3.59 11.93\n      Q-6.38 12.14-7.29 11.64L-6.67 11.09Q-10.34 10.6-11.31 9.17Q-12.93 8.96-13.92 8.16\n      L-12.97 7.66Q-14.78 6.41-14.89 4.62L-15.87 5.17Q-16.57 4.16-15.72 2.52\n      Q-17.16 2.21-17.1.85L-15.72 1.27Q-16.7-.22-16.26-1.23Z\"/>\n    <path id=\"black-ear\" fill=\"var(--ink)\" d=\"M-4.81.46Q-5.8-8.64-4.31-10.23Q-3.25-11.63-1.35-10.85\n      Q2.9-9.02 6.5-4.3L6 0Z\"/>\n    <ellipse id=\"black-bean\" rx=\"1.53\" ry=\"1.93\" fill=\"#fff\"/>\n    <g id=\"black-kitten\">\n      <use href=\"#black-ear\" transform=\"translate(-9 -3) rotate(-8)\"/>\n      <use href=\"#black-ear\" transform=\"translate(9 -3) scale(-1 1) rotate(-4)\"/>\n      <use href=\"#black-head\"/>\n      <use href=\"#black-bean\" x=\"-6.02\" y=\"1.65\"/>\n      <use href=\"#black-bean\" x=\"4.66\" y=\"1.4\"/>\n    </g>\n    <path id=\"black-paw\" fill=\"var(--ink)\" d=\"M-4.8-3Q-4.86-6.48-.32-6.42Q4.64-6.13 4.89-2.3\n      C5.41 2.06 3.9 5.28-.31 5.25Q-5.33 5.38-4.8-3Z\"/>\n    <g id=\"black-light\">\n      <circle r=\"7.4\" fill=\"url(#black-sun)\"/>\n      <circle r=\"2.48\" fill=\"#ffd568\" stroke=\"#e7a933\" stroke-width=\".65\"/>\n      <circle r=\"1.34\" fill=\"#fffde7\"/>\n    </g>\n    <g id=\"black-sleep\">\n      <circle r=\"5\" fill=\"#d9edfa\" fill-opacity=\".78\" stroke=\"#a0bfd0\" stroke-width=\".68\"/>\n      <path d=\"M-3.21-.88Q-2.59-2.8-.87-3.03\" fill=\"none\" stroke=\"white\" stroke-width=\"1.1\"/>\n      <circle cx=\"2.62\" cy=\"1.7\" r=\".65\" fill=\"white\"/>\n    </g>\n  </defs>\n</svg><template id=\"black-letter\">\n  <div class=\"message\">\n    <svg class=\"avatar\" viewBox=\"-20 -19 40 40\" aria-hidden=\"true\">\n      <g fill=\"var(--ink)\" transform=\"translate(-1.5 2.1)\">\n        <path d=\"M-10 1Q-13.41 6.7-12.6 9.27L-13.21 9.11Q-12.67 14-8.56 14Q-8.9 16.29-6.06 16.44Q-3 16.84-2.12 15H1Q2.21 17.47 5.55 16.6Q7.53 16 7.39 14.77Q13.6 13.13 12.62 8.74L11.94 9.23Q11.81 5.08 9 1\"/>\n        <path d=\"M7 12Q18 13 16 4\" fill=\"none\" stroke=\"var(--ink)\" stroke-width=\"4.7\"/>\n        <use href=\"#black-kitten\" transform=\"translate(0 -3.45) rotate(11) scale(.92)\"/>\n      </g>\n    </svg>\n    <div class=\"bubble\">\n      <svg class=\"cat\" aria-hidden=\"true\">\n        <path data-part=\"tail\" fill=\"none\" stroke=\"var(--ink)\" stroke-width=\"7.6\"/>\n        <path data-part=\"fluff\" class=\"for-sleep\" fill=\"var(--ink)\"\n          d=\"M-3 9Q-6 7-6 4L-7.2 4.44L-6.43 1.1L-7.41 1.43Q-7.29-2.2-5.75-3.3\n            L-6.8-3.75Q-5.79-6.2-3.93-6.6L-4-7.79L-1.4-7.35Q3.85-8.23 5.5-4.2L6.5-4.5\n            Q7.43-2 6.54-.66L7.73-1.02L6.36 2.77L7.33 3.23Q6.85 6.87 2.69 8.57Z\"/>\n        <use href=\"#black-paw\" data-part=\"hindFar\"/><use href=\"#black-paw\" data-part=\"hind\"/>\n        <path data-part=\"leg\" fill=\"none\" stroke=\"var(--ink)\" stroke-width=\"8.7\"/>\n        <use href=\"#black-paw\" data-part=\"foreFar\"/><use href=\"#black-paw\" data-part=\"fore\"/>\n        <path data-part=\"body\" fill=\"var(--ink)\" stroke=\"var(--ink)\" stroke-width=\"1.1\"/>\n        <g data-part=\"head\">\n          <use data-part=\"earL\" href=\"#black-ear\"/><use data-part=\"earR\" href=\"#black-ear\"/>\n          <g data-part=\"face\">\n            <g data-part=\"eyes\">\n              <use data-part=\"left\" href=\"#black-bean\"/><use data-part=\"right\" href=\"#black-bean\"/>\n            </g>\n            <path data-part=\"lids\" fill=\"none\" stroke=\"white\" stroke-width=\"1.14\"/>\n            <ellipse data-part=\"yawn\" class=\"for-sleep\" rx=\"1.89\" ry=\"2.59\" fill=\"#ffb8b1\"/>\n          </g>\n        </g>\n        <g data-part=\"pillow\" class=\"for-sleep\" stroke=\"#fff\" stroke-opacity=\".55\" stroke-width=\".59\">\n          <use href=\"#black-paw\" transform=\"translate(-4.3 0) rotate(9) scale(.91 .61)\"/>\n          <use href=\"#black-paw\" transform=\"translate(4.3 .35) rotate(-9) scale(.95 .64)\"/>\n        </g>\n        <g class=\"for-light\">\n          <use data-part=\"glow\" href=\"#black-light\"/>\n          <use data-part=\"dust\" href=\"#black-sparkle\" color=\"#efaf39\"/>\n          <path data-part=\"clap\" d=\"M-9 3l-3 2M-7 5l-1 3M8 4l2.5 2M6 5l.7 3\" fill=\"none\" stroke=\"#e9ac3d\" stroke-width=\"1.4\"/>\n        </g>\n        <g class=\"for-stars\">\n          <g data-part=\"starA\"><use href=\"#black-star\"/><use href=\"#black-sparkle\" x=\"-6\" y=\"4.5\" color=\"#f3b443\"/></g>\n          <g data-part=\"starB\"><use href=\"#black-star\"/><use href=\"#black-sparkle\" x=\"5.7\" y=\"4.5\" color=\"#e9ab32\"/></g>\n          <path data-part=\"press\" fill=\"none\" stroke=\"#dea040\" stroke-width=\"1.28\" d=\"M-5 0l-1.4 1.9M0 1v2.35M5 0l1.4 1.9\"/>\n          <g data-part=\"purr\" fill=\"none\" stroke=\"#817d78\" stroke-width=\"1.02\">\n            <path d=\"M-2.7 1Q-4-1-3-3M-6 1Q-7-2-6-3\"/>\n          </g>\n        </g>\n        <g class=\"for-sleep\">\n          <use data-part=\"snot\" href=\"#black-sleep\"/>\n          <g data-part=\"burst\" stroke=\"#88b3cc\" stroke-width=\"1.25\" fill=\"none\">\n            <path d=\"M-5 1l-3 1M-4-3l-2-2M0-5l.3-3M-3 4l-1.6 2.5M3 4l1.9 2\"/>\n          </g>\n          <path data-part=\"startle\" d=\"M-4-1l-4-4M.2-3l-.7-5M4-2l2.6-4\" fill=\"none\" stroke=\"#e7a339\" stroke-width=\"1.68\"/>\n        </g>\n      </svg>\n      <span class=\"words\"></span>\n    </div>\n  </div>\n</template><svg width=\"0\" height=\"0\" style=\"position:absolute\" aria-hidden=\"true\">\n  <defs>\n    <!-- 大耳轮和往下收的小半圈内耳，根部由额头遮住。 -->\n    <g id=\"ice-ear\">\n      <path d=\"M-4 2C-6.6-.6-4.7-5 0-5 4.6-5 6.1-.6 3.7 2.6L0 5Z\" fill=\"#fffefa\" stroke=\"#8e979f\" stroke-width=\"1.45\"/>\n      <ellipse rx=\"2.52\" ry=\"2.34\" fill=\"#d7bca4\"/>\n    </g>\n    <g id=\"ice-muzzle\">\n      <ellipse cx=\"0\" cy=\"1.6\" rx=\"5.65\" ry=\"4.05\" fill=\"#f5e6d1\"/>\n      <path d=\"M-2.85-.1Q-2.85-1.65 0-1.65T2.85-.1C2.85 1.05 1.1 2.1 0 2.1S-2.85 1.05-2.85-.1\" fill=\"#51413b\"/>\n    </g>\n    <g id=\"ice-knot\">\n      <path d=\"M.3 1.2Q-2.5 7-10 6.1L-7.8 3.2-10.5 1.9Q-6.1-1.3-.3-1.1Z\" fill=\"#b1cce0\" stroke=\"#7c9eb8\" stroke-width=\"1.05\"/>\n      <path d=\"M-6.6.8L-4.6 5.3M-4.4.45L-2.7 4.3\" stroke=\"#f9fcfd\" stroke-width=\"1.05\"/>\n      <path d=\"M.6.6Q-5.6.4-7.6-4.3Q-4.7-5.4-1.2-3.4L2 .4\" fill=\"#8eafc8\" stroke=\"#7c9eb8\"/>\n      <rect x=\"-2.2\" y=\"-2\" width=\"4.8\" height=\"5.1\" rx=\"1.7\" transform=\"rotate(-19)\" fill=\"#bcd9eb\" stroke=\"#789cb9\"/>\n    </g>\n    <g id=\"ice-toes\" fill=\"none\" stroke=\"#b6b4ad\" stroke-width=\".83\">\n      <path d=\"M-1.45 2.15l-.2 1.25M.93 2.38l.16 1.25\"/>\n    </g>\n    <g id=\"ice-portrait\">\n      <path d=\"M-15.7 16Q-14 4-1 3T16 16\" fill=\"#fffefa\" stroke=\"#8e979f\" stroke-width=\"1.4\"/>\n      <path d=\"M-13 5Q-4 12 12 6L9 11Q0 15-12 10Z\" fill=\"#94b8d2\"/>\n      <use href=\"#ice-knot\" transform=\"translate(-8 7) scale(.92)\"/>\n      <g transform=\"translate(0 -2) rotate(-6)\">\n        <use href=\"#ice-ear\" x=\"-10.2\" y=\"-6.8\"/><use href=\"#ice-ear\" x=\"10.2\" y=\"-6.8\"/>\n        <path d=\"M-15 1C-15-6-8-10 0-10S15-6 15 1C15 9 8 10 0 10S-15 8-15 1Z\" fill=\"#fffefa\" stroke=\"#8e979f\" stroke-width=\"1.45\"/>\n        <circle cx=\"-5.8\" cy=\".6\" r=\"1.43\" fill=\"#51413b\"/><circle cx=\"6.7\" cy=\".6\" r=\"1.43\" fill=\"#51413b\"/>\n        <use href=\"#ice-muzzle\" x=\".6\" y=\"2.1\"/>\n        <path d=\"M.6 4V5.7Q1.4 6.45 2.4 5.75\" stroke=\"#584b40\" fill=\"none\" stroke-width=\".9\"/>\n      </g>\n      <path d=\"M-19 14Q-10 10 0 14Q8 11 20 14V21H-19Z\" fill=\"#fcf9f3\"/>\n      <g fill=\"#fffefa\" stroke=\"#8e979f\" stroke-width=\"1.35\"><ellipse cx=\"-7.2\" cy=\"13.2\" rx=\"5.65\" ry=\"4\"/><ellipse cx=\"7.7\" cy=\"12.3\" rx=\"5.14\" ry=\"4\"/></g>\n      <use href=\"#ice-toes\" x=\"-7.2\" y=\"13\"/><use href=\"#ice-toes\" x=\"7.7\" y=\"12.3\"/>\n    </g>\n  </defs>\n</svg>\n<template id=\"polar-letter\">\n  <div class=\"message\">\n    <svg class=\"portrait\" viewBox=\"-19 -19 38 38\" aria-hidden=\"true\"><use href=\"#ice-portrait\"/></svg>\n    <div class=\"bubble\">\n      <svg class=\"ice\" aria-hidden=\"true\" fill=\"#fffefa\" stroke=\"#8e979f\" stroke-width=\"1.45\">\n        <g data-part=\"rump\">\n          <path d=\"M11 1C3-9-7-2.5-1.3 5.2Q1 8 6.6 7Z\"/>\n        </g>\n        <path data-part=\"farFoot\" fill=\"#eef4f6\" d=\"M9-1Q6-1 3-3C-3-7-7-1-2 3Q1 5 9 5Z\"/>\n        <g data-part=\"ears\" stroke=\"none\">\n          <use href=\"#ice-ear\" data-part=\"earL\"/><use href=\"#ice-ear\" data-part=\"earR\"/>\n        </g>\n        <path data-part=\"body\"/>\n        <path data-part=\"hind\"/>\n        <g data-part=\"pads\" fill=\"#dba89f\" stroke=\"none\">\n          <ellipse cx=\".45\" cy=\".95\" rx=\"1.95\" ry=\"1.42\"/>\n          <circle cx=\"-2.1\" cy=\"-.7\" r=\".73\"/><circle cx=\"-.64\" cy=\"-2.02\" r=\".77\"/>\n          <circle cx=\"1.28\" cy=\"-1.92\" r=\".73\"/>\n        </g>\n        <g data-part=\"face\" stroke=\"none\">\n          <use href=\"#ice-knot\" transform=\"translate(-14.5 -1.2) rotate(6) scale(.8)\"/>\n          <g data-part=\"look\">\n            <g data-part=\"eyeL\"></g><g data-part=\"eyeR\"></g>\n            <use href=\"#ice-muzzle\" x=\"0\" y=\"1\"/>\n            <path data-part=\"mouth\" d=\"M0 2.9V4.2Q.7 5 1.8 4.25\" fill=\"none\" stroke=\"#584b40\" stroke-width=\".94\"/>\n            <ellipse data-part=\"yawn\" rx=\"1.95\" ry=\"2\" fill=\"#715248\"/>\n          </g>\n        </g>\n        <g data-part=\"guest\" stroke=\"none\"></g>\n        <g data-part=\"arms\">\n          <g data-part=\"armL\"><path/><use href=\"#ice-toes\"/></g>\n          <g data-part=\"armR\"><path/><use href=\"#ice-toes\"/></g>\n        </g>\n        <path data-part=\"love\" stroke=\"none\" fill=\"#d37770\" d=\"M0 4C-10-2-3.5-7.2 0-3Q3.2-7.2 5-3.7Q6-1.1 0 4\"/>\n      </svg>\n      <span class=\"words\"></span>\n    </div>\n  </div>\n</template>";
const css=".message.snow {--edge:#baa99f;--pastel:#f4ceae;--pale:#ffebd8;--fur:#fffefa;--portrait:#ffdfbd;--hem:#d9ad90}\n.message.snow.out {flex-direction:row-reverse;--edge:#a5adbe;--pastel:#bfd5f8;--pale:#e1edff;--fur:#fff;--portrait:#cfe4fc;--hem:#91add6}\n.message.grey {--edge:#a4a1a5;--silver:#d3d0d1;--stripe:#b6b2b5;--fur:#fffefb;--portrait:#f1dfdf;--ink:#655e66}\n.message.grey.out {flex-direction:row-reverse;--edge:#9496a2;--silver:#c5c7d0;--stripe:#a4a6b2;--fur:#fff;--portrait:#dde0ea;--ink:#595b6b}\n.message.black{--ink:#161616;--portrait:#fffdf6}\n*{box-sizing:border-box}svg{display:block;stroke-linecap:round;stroke-linejoin:round}.message.in :is(.portrait,.avatar,.cat){transform:scaleX(-1)}.bubble{position:relative;width:fit-content;max-width:100%;min-width:42px;padding:3px 11.5px;color:#465363;font:400 14px/20px \"PingFang SC\",\"Microsoft YaHei\",sans-serif;overflow-wrap:anywhere;line-break:strict}\n.black .bubble{color:white;min-width:48px;padding:3px 12px 3px 20px}\n.black.in .bubble{padding:3px 20px 3px 12px}\n.cat{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}\n.words{position:relative;display:block;white-space:pre-wrap;min-height:20px}.polar .bubble{padding:3px 39px 3px 11.5px;min-width:66px;color:#475264}\n.polar .ice{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}\n.polar time{margin:7px 3px 0}\n.polar .guest-snow{--edge:#a5adbe;--pastel:#bfd5f8;--pale:#e1edff;--fur:#fff;--hem:#91add6}\n.polar .guest-grey{--edge:#9496a2;--silver:#c5c7d0;--stripe:#a4a6b2;--fur:#fff;--ink:#595b6b}\n.polar .guest-black{--edge:#161616;--fur:#161616;--ink:#161616}\n:host{display:block;max-width:100%;width:fit-content}\n.message .bubble{font:inherit;letter-spacing:inherit;min-width:66px;padding-block:6px}\n.polar .bubble{min-width:88px}\n";
const painters={};
painters.snow=(()=>{
    const cats = new Map()
    let clock=0
    function move(node, transform) {
  node.setAttribute('transform', transform);
}

// 面朝左。落地后脚向后蹬，离地时沿弧线向前够。后脚只轻轻跟一下。
function step(node, phase, x, y, front) {
  const p = phase % 1;
  const stance = front ? .58 : .69;
  const swing = Math.max(0, (p - stance) / (1 - stance));
  const arc = Math.sin(Math.PI * swing);
  const travel = p < stance ? 2 * p / stance - 1 : Math.cos(Math.PI * swing);
  const stride = front ? 3.4 : 1.25;
  const lift = (front ? 3.55 : 1.55) * arc ** 1.45;
  const tilt = (front ? 15 : 5) * arc * travel;
  move(node, `translate(${x + stride * travel} ${y - lift}) rotate(${tilt})`);
}

// 两次落脚之间，起伏从肩传到腰，再传到尾根。短消息的背弧收得更浅。
function sway({body, tail, w, h}, t, nod) {
  const middle = Math.cos(4 * Math.PI * (t - .14));
  const hips = Math.cos(4 * Math.PI * (t - .22));
  const shoulder = .74 * nod;
  const rump = .6 * hips;
  const arch = (.55 - 1.05 * middle) * Math.min(1, w / 96);
  const belly = h + .46 + .68 * middle;
  const front = h + .45 * nod;
  const back = h + .38 * hips;
  const r = 7.4;
  body.setAttribute('d', `M${r} ${shoulder}
    C${w*.34} ${shoulder - arch} ${w*.66} ${rump - arch} ${w-r} ${rump}
    q${r} 0 ${r} ${r} V${back-r} q0 ${r} -${r} ${r}
    C${w*.66} ${belly} ${w*.34} ${belly} ${r} ${front}
    Q0 ${front} 0 ${front-r} V${shoulder+r} Q0 ${shoulder} ${r} ${shoulder}Z`);
  const wag = 20 * Math.sin(2 * Math.PI * (t - .23)) + 3 * hips;
  move(tail, `translate(${w} ${rump}) rotate(${wag} -4.5 3.5)`);
}

function pose(cat) {
  const {w, h, head, face, nearFront, farFront, nearHind, farHind, offset} = cat;
  const t = (clock / 1120 + offset) % 1;
  const rock = Math.sin(2 * Math.PI * (t - .08));
  const nod = Math.cos(4 * Math.PI * (t - .06));
  const turn = `translate(${1.05 * rock - .75} ${.65 * nod - .55}) rotate(${7 * rock} 10 6)`;
  sway(cat, t, nod);
  move(head, turn);
  move(face, turn);
  const lag = 14 * Math.sin(2 * Math.PI * (t - .21));
  move(cat.puff, `rotate(${lag} -5.4 -8)`);
  step(nearFront, t, 8.6, h, true);
  step(farFront, t + .5, Math.min(18.8, w - 23), h, true);
  step(nearHind, t + .34, w - 6.4, h, false);
  step(farHind, t + .84, w - 11.8, h, false);
}

function fit(box) {
  const cat = cats.get(box);
  const w = cat.w = box.offsetWidth;
  const h = cat.h = box.offsetHeight;
  move(cat.drops, `translate(0 ${h})`);
  move(cat.bead, `translate(${w + .85} 3.7)`);
  pose(cat);
}

    function addMessage([side, words],lead) {
  const row = library.content.querySelector('#snow-letter').content.firstElementChild.cloneNode(true);
  const find = selector => row.querySelector(selector);
  row.classList.add(side);
  find('.words').textContent = words;
  const box = find('.bubble');
  const id = 'snow-cat-' + cats.size;
  find('.silhouette').id = id;
  for (const use of row.querySelectorAll('.outline, .coat')) use.setAttribute('href', '#' + id);
  cats.set(box, {
    body: find('.body'), tail: find('.tail'), drops: find('.drops'), bead: find('.bead'),
    head: find('.head'), face: find('.face'), puff: find('.puff'),
    nearFront: find('.near.front'), farFront: find('.far.front'),
    nearHind: find('.near.hind'), farHind: find('.far.hind'),
    offset: (.16 + cats.size * .382) % 1
  });

      return row
    }
    return {addMessage,fit,cats,pose,setTime(ms){clock=ms}}
  })();
painters.grey=(()=>{
    const cats = new Map()
    let clock=0
    function move(node, transform) {
  node.setAttribute('transform', transform);
}

// 每个动作沿同一条时间线推进，起身与下一轮的第一步相接。
const cycle = 6720;
function ease(a, b, t) {
  const f = Math.max(0, Math.min(1, (t-a)/(b-a)));
  return f*f*(3-2*f);
}
function span(t, a, b, c, d) {
  return ease(a,b,t) - ease(c,d,t);
}
function mix(a,b,f) { return a + (b-a)*f; }

function step(node, phase, x, y, front, fold) {
  const p = phase % 1;
  const stance = front ? .58 : .69;
  const swing = Math.max(0, (p - stance) / (1 - stance));
  const arc = Math.sin(Math.PI * swing);
  const travel = p < stance ? 2*p/stance - 1 : Math.cos(Math.PI*swing);
  const stride = (front ? 3.4 : 1.25) * (1-fold);
  const lift = (front ? 3.55 : 1.55) * arc**1.45 * (1-fold) + fold*2;
  const tilt = (front ? 15 : 5) * arc * travel * (1-fold);
  move(node, `translate(${x + stride*travel} ${y-lift}) rotate(${tilt}) scale(1 ${1-.58*fold})`);
}

function settle(cat, stride, hips, paws, thump, puff, breath) {
  const {body,w,h,nearFront,farFront,nearHind,farHind,socks} = cat;
  const bob = delay => Math.cos(4*Math.PI*(stride-delay));
  const front = mix(.72*bob(.06), 1.2, paws);
  const back = mix(.6*bob(.22), 1.8, hips) + 1.6*thump;
  const belly = h + mix(.45*bob(.14), 3.6, paws);
  const low = h + mix(.42*bob(.22), 3.9, hips) + thump;
  const bend = mix(.52-bob(.14), 4.6+3.25*puff+.45*breath, hips);
  const r = 7.4 + hips * Math.min(6.3,w*.13);
  body.setAttribute('d', `M${r} ${front}
    C${w*.34} ${front-bend} ${w*.66} ${back-bend} ${w-r} ${back}
    Q${w} ${back} ${w} ${back+r} V${low-r}
    Q${w} ${low} ${w-r} ${low}
    C${w*.67} ${low} ${w*.31} ${belly} ${r} ${belly}
    Q0 ${belly} 0 ${belly-r} V${front+r}
    Q0 ${front} ${r} ${front}Z`);
  step(nearFront,stride,8.6,h,true,paws);
  step(farFront,stride+.5,Math.min(18.8,w-23),h,true,paws);
  step(nearHind,stride+.34,w-6.4,h,false,hips);
  step(farHind,stride+.84,w-11.8,h,false,hips);
  socks.style.opacity = paws;
  move(socks,`translate(${4-2*paws} ${h+1.5}) scale(${paws})`);
}

function swish({line,tail,under,tap,w,h}, t, stride) {
  const curl = span(t,1.94,2.5,5.92,6.48);
  const swing = Math.sin(2*Math.PI*(stride-.12));
  const up = span(t,2.95,3.32,3.36,3.51) + span(t,3.56,3.8,3.84,3.99);
  const hit = span(t,3.46,3.51,3.54,3.68) + span(t,3.94,3.99,4.02,4.16);
  const length = Math.min(18,w*.34);
  // 尾根始终压在后腿后面。尾尖先落地，再沿肚皮往前拢。
  const drop = ease(0,.76,curl);
  const tuck = ease(.53,1,curl);
  const x = mix(mix(5.1+1.45*swing, 7, drop), -length+1.7*up, tuck);
  const y = mix(-13+1.4*swing, 7-6.3*up+hit, drop);
  const elbow = mix(-3.5,1.5,drop);
  const bend = mix(-6,3.6,drop) + 3*tuck + up;
  const joint = mix(4.6,2.7,drop);
  const reach = mix(x+.2,x*.52,tuck);
  move(tail,`translate(${w} ${h})`);
  line.setAttribute('d',`M${x} ${y}
    C${reach} ${mix(-7,6.5+hit-1.5*up,drop)} ${mix(5.7,2.7,drop)} ${bend} ${joint} ${elbow}
    C${mix(3.1,2.7,drop)} ${mix(-1,-3.3,drop)} 0 ${mix(.7,-6,drop)} -6 ${mix(-3,-8.5,drop)}`);
  // 遮住尾根，仅将卷过身前的末梢叠到腹部上。
  under.setAttribute('d',`M${w-31} ${h+14}v${-18*tuck}h21l8 4v17Z`);
  tap.style.opacity = hit;
  move(tap,`translate(${w-length-5} ${h+9}) scale(${hit})`);
}

function mood(cat,t,stride,paws,puff) {
  const {head,face,look,earL,earR,eyeL,eyeR,lidL,lidR,pout,blushL,blushR,huff} = cat;
  const sulk = span(t,1.83,2.22,5.89,6.28);
  const peek = span(t,4.53,4.72,5.21,5.33);
  const listen = span(t,4.25,4.5,5.34,5.62);
  const turn = span(t,2.12,2.59,5.74,6.32) - .66*peek;
  const rock = Math.sin(2*Math.PI*(stride-.08));
  const nod = Math.cos(4*Math.PI*(stride-.06));
  const angle = 6*rock*(1-paws) - 8*turn + 5*peek;
  const x = mix(.9*rock-1, -3.5, paws);
  const y = mix(.63*nod-1.35, -.95, paws)-puff;
  const lean = `translate(${x} ${y}) rotate(${angle} 10 5) scale(${1+.08*puff} 1)`;
  move(head,lean);
  move(face,lean);
  move(earL,`translate(1 -3) rotate(${-3-31*sulk+36*listen})`);
  move(earR,`translate(19 -3) scale(-1 1) rotate(${-6-26*sulk})`);
  move(look,`translate(${9.25+3.8*turn-1.35*peek} ${.65+.2*paws})`);
  move(blushL,`translate(-7.25 2.95) scale(${1+.24*sulk})`);
  move(blushR,`translate(7.25 2.95) scale(${1+.24*sulk})`);
  move(eyeL,`translate(${-4.6-.91*peek} 0) scale(1 ${1-sulk+peek})`);
  move(eyeR,`translate(4.6 0) scale(1 ${1-sulk})`);
  lidL.style.opacity = sulk-peek;
  lidR.style.opacity = pout.style.opacity = sulk;
  const sigh = span(t,2.57,2.82,2.93,3.15);
  huff.style.opacity = sigh;
  move(huff,`translate(${-9.2-5*ease(2.57,3.15,t)} ${5-6*ease(2.57,3.15,t)}) scale(${sigh})`);
}
function pose(cat) {
  const t = ((clock - cat.start + cycle) % cycle) / 1000;
  const stride = t/1.12;
  const hips = span(t,1.72,2.05,5.95,6.43);
  const paws = span(t,1.95,2.31,5.79,6.14);
  const thump = span(t,1.93,2.05,2.06,2.27);
  const puff = span(t,2.13,2.56,2.62,3.08);
  settle(cat,stride,hips,paws,thump,puff,Math.sin(t*4));
  swish(cat,t,stride);
  mood(cat,t,stride,paws,puff);
}
function fit(box) {
  const cat = cats.get(box);
  cat.w = box.offsetWidth;
  cat.h = box.offsetHeight;
  pose(cat);
}

    function addMessage([side, words],lead) {
  const row = library.content.querySelector('#grey-letter').content.firstElementChild.cloneNode(true);
  const find = selector => row.querySelector(selector);
  row.classList.add(side);
  find('.words').textContent = words;
  const box = find('.bubble');
  const id = 'grey-cat-' + cats.size;
  find('.silhouette').id = id;
  for (const use of row.querySelectorAll('.outline, .coat')) use.setAttribute('href', '#' + id);
  find('.tail-line').id = id+'-line';
  for (const use of row.querySelectorAll('.tail use')) use.setAttribute('href','#'+id+'-line');
  find('.tail').id = id+'-tail';
  find('.wrap').id = id+'-wrap';
  find('.behind').setAttribute('href', '#'+id+'-tail');
  find('.tip').setAttribute('href', '#'+id+'-tail');
  find('.tip').setAttribute('clip-path', 'url(#'+id+'-wrap)');
  cats.set(box, {
    body: find('.body'), tail: find('.tail'), line: find('.tail-line'),
    under: find('.under'), tap: find('.tap'), socks: find('.socks'),
    head: find('.head'), face: find('.face'), look: find('.look'), huff: find('.huff'),
    earL: find('.left-ear'), earR: find('.right-ear'),
    eyeL: find('.left-eye'), eyeR: find('.right-eye'), pout: find('.pout'),
    lidL: find('.left-lid'), lidR: find('.right-lid'),
    blushL: find('.left-cheek'), blushR: find('.right-cheek'),
    nearFront: find('.near.front'), farFront: find('.far.front'),
    nearHind: find('.near.hind'), farHind: find('.far.hind'),
    start: clock - lead
  });

      return row
    }
    return {addMessage,fit,cats,pose,setTime(ms){clock=ms}}
  })();
painters.black=(()=>{
    const cats = new Map()
    let clock=0
    const actions = ['light','stars','sleep'];
const cycle = 7200;
const tau = 2*Math.PI;

function ease(a,b,t) {
  const x = Math.max(0,Math.min(1,(t-a)/(b-a)));
  return x*x*(3-2*x);
}
function pulse(t,a,b,c,d) { return ease(a,b,t) - ease(c,d,t); }
function mix(x,y,k) { return x + k*(y-x); }
function path(node,d) { node.setAttribute('d',d); }
function place(node,x,y,angle=0,sx=1,sy=sx) {
  node.setAttribute('transform',`translate(${x} ${y}) rotate(${angle}) scale(${sx} ${sy})`);
}
function pop(node,x,y,k,angle=0) {
  node.style.opacity = Math.min(1,k*3);
  place(node,x,y,angle,k);
}

// 一轮正好六个步态周期。每只猫可以分别收起前后腿，胸口和腰背跟着落地。
function foot(node,phase,x,y,front,walk,dx,dy,squash) {
  const p = phase%1, contact = front ? .57 : .68;
  const swing = Math.max(0,(p-contact)/(1-contact));
  const travel = p<contact ? 2*p/contact-1 : Math.cos(Math.PI*swing);
  const lift = Math.sin(Math.PI*swing)**1.4 * walk;
  place(node,x+dx+(front?3.62:1.55)*travel*walk,y+dy-(front?3.87:1.83)*lift,
    (front?18:7)*lift*travel,1+.18*squash,1-.21*squash);
}
function body(cat,m) {
  const {w,h,n} = cat;
  const {step,walk,hips,chest,arch,shift,reach,join,raise,knead,fold} = m;
  const bob = delay => Math.cos(2*tau*(step-delay))*walk;
  const f = chest+.62*bob(.07), b = hips+.57*bob(.21);
  const top = Math.min(12,w*.19);
  const bottom = h+.42*bob(.12)+fold*3.5+Math.abs(knead)*.8;
  const rear = h+.42*bob(.2)+fold*3.1+Math.max(0,hips)*.73;
  const end = w+shift;
  const curve = arch+.61*(1-bob(.12));
  // 耳根、额头和脸颊就是气泡左上角。脸动时，两端的切线仍顺着边框。
  const {x,y,tilt} = m;
  const angle = tilt*Math.PI/180;
  const c = Math.cos(angle), s = Math.sin(angle);
  const point = (u,v) => `${x+c*u-s*v} ${y+s*u+c*v}`;
  const chin = Math.min(bottom-10,y+13.9);
  const shoulder = Math.min(x+17.8,end-top-4);
  const span = end-top-shoulder;
  path(n.body,`M${shoulder} ${f}
    C${shoulder+span*.33} ${f-curve} ${shoulder+span*.67} ${b-curve} ${end-top} ${b}
    Q${end} ${b} ${end} ${b+top} V${rear-10}
    Q${end} ${rear} ${end-10} ${rear}
    C${w*.67} ${rear} ${w*.31} ${bottom} 10 ${bottom}
    Q0 ${bottom} 0 ${bottom-10}V${chin}
    C0 ${chin-4} ${point(-12.91,7.58)} ${point(-13.04,4.28)}
    Q${point(-14.25,4.2)} ${point(-14.84,2.97)}L${point(-13.31,2.94)}
    Q${point(-14.87,2.11)} ${point(-14.62,.84)}L${point(-13.19,1.46)}
    Q${point(-13.2,-6.93)} ${point(-3.3,-7.36)}
    L${point(-4.1,-8.26)}Q${point(-2.47,-8.45)} ${point(-1.3,-7.52)}
    Q${point(-.55,-8.88)} ${point(1.92,-8.96)}L${point(1.09,-7.57)}
    Q${point(11.1,-7.7)} ${point(12.52,-3.17)}
    C${point(13.69,-.51)} ${shoulder-3.7} ${f} ${shoulder} ${f}Z`);
  foot(n.hindFar,step+.83,w-13.5,h-.85,false,walk,shift,.52*hips-4*fold,fold);
  foot(n.hind,step+.33,w-6.1,h+.05,false,walk,shift-3*fold,.2*hips-3*fold,fold);
  const pressL = Math.max(0,knead), pressR = Math.max(0,-knead);
  foot(n.foreFar,step+.5,16.54,h-.55,true,walk,-reach-join,2.22*pressR-4.2*pressL-raise-fold*3,pressR+fold);
  foot(n.fore,step,5.84,h+.28,true,walk,-reach+join+4*fold,2.22*pressL-4.2*pressR-raise-fold*3,pressL+fold);
  path(n.leg,`M8 ${h-9}Q6 ${h-4} ${5.84-reach+join} ${h-raise-fold*2}`);
  n.leg.style.opacity = ease(0,3,reach);
  tail(n,m,end,b);
}

// 尾根埋在背线最末端，转向时先动根部，尾梢迟半拍。
function tail(n,m,end,b) {
  const {step,walk,wag,curl,fluff} = m;
  const wave = Math.sin(tau*(step-.14))*walk;
  const flex = wave*1.76+wag;
  const tx = mix(2.1+flex,-14,curl), ty = mix(-10.3+wave,-3,curl);
  const jointX = mix(7.33+.32*flex,-3,curl);
  const jointY = mix(-2.88,-5.8,curl);
  place(n.tail,end,b);
  path(n.tail,`M-8 7C3.8 7 ${mix(7.31+.42*flex,5,curl)} ${mix(2.62,-5.2,curl)} ${jointX} ${jointY}
    C${mix(7.36+.31*flex,-7,curl)} ${mix(ty-1,-6.09,curl)}
      ${mix(tx+2.28,-8.72,curl)} ${mix(ty-3.77,-.97,curl)} ${tx} ${ty}`);
  if (n.fluff) pop(n.fluff,end+tx+1,b+ty+2,fluff,flex*3-19);
}
function expression(n,m) {
  const {x,y,tilt,ear,close,gazeX,gazeY,surprise,smile} = m;
  place(n.head,x,y,tilt);
  place(n.earL,-7.9,-2,-8+ear,.84,.85);
  place(n.earR,7.74,-2,4-ear*.8,-.84,.85);
  place(n.face,-1.34+gazeX*1.65,.83+gazeY*1.25,0,.92);
  place(n.eyes,0,0,0,1,(1-close));
  const size = 1+.34*surprise;
  place(n.left,-5.34,.12,0,size);
  place(n.right,5.34,-.12,0,size);
  const arc = mix(1.25,-2.02,smile);
  path(n.lids,`M-7.1 0q1.82 ${arc} 3.58 0M3.54 0q1.82 ${arc} 3.58 0`);
  n.lids.style.opacity = ease(.65,.92,close);
}

// 合爪后，光点从脚边绕到耳朵外面。小猫还在看自己的爪子，慢半拍才抬头。
function light({n,h},m,t) {
  const crouch = pulse(t,1,1.66,2.5,2.79);
  const wiggle = pulse(t,1.42,1.63,2.34,2.54)*Math.sin((t-1.54)*tau*2.2);
  const leap = pulse(t,2.43,2.65,2.66,2.82);
  const caught = pulse(t,2.52,2.81,3.68,4.35);
  const impact = pulse(t,2.74,2.83,2.88,3.1);
  const watch = pulse(t,3.45,4.06,4.42,4.87);
  const listen = pulse(t,4.29,4.92,5.88,6.54);
  const shake = pulse(t,5.86,5.97,6.26,6.43)*Math.sin((t-5.84)*tau*4);
  m.walk = 1-pulse(t,.88,1.36,6.21,6.91);
  m.ear = -20*crouch-27*impact+12*listen;
  m.chest = 1.64*crouch-1.3*leap+1.94*impact;
  m.hips = -3.9*crouch+1.34*wiggle+1.2*caught;
  m.arch = 1.7*crouch+2*leap-1.2*impact;
  m.shift = wiggle*2.25-2*caught;
  m.wag = 3.6*wiggle-4.5*leap+2.4*Math.sin(t*tau)*caught+1.6*shake;
  m.reach = 14*caught;
  m.join = 1.59*pulse(t,2.67,2.81,3.49,3.86);
  m.raise = leap*6-1.83*impact;
  m.x += .45*crouch-2.28*caught-.81*watch+shake*.95;
  m.y += 2.46*crouch-1.57*leap+3.49*caught+1.1*impact+watch-.74*listen;
  m.tilt += -5*crouch+6*watch-7.5*listen+6*shake;
  m.close = pulse(t,2.67,2.79,3.06,3.27)+pulse(t,5.94,6.01,6.28,6.43);
  m.surprise = .68*crouch+.88*listen;
  const angle = tau*t/7.2;
  const down = ease(.52,2.33,t), approach = ease(1.53,2.51,t);
  const escape = ease(3.39,4.07,t), rise = ease(3.87,4.98,t), fly = ease(5.84,6.87,t);
  const startX = -14+2.8*Math.sin(angle*4), startY = -3+6*Math.sin(angle*3)+1.2*Math.sin(angle*6);
  const x = mix(mix(startX,-3.45,approach)-escape*14+5.33*rise,startX,fly);
  const y = mix(mix(startY,h+1,down)-escape*8-rise*(h+6)+rise*1.2*Math.sin(angle*6),startY,fly);
  const notice = ease(3.84,4.5,t);
  m.gazeX = Math.max(-1,Math.min(1,(x-m.x)/14))*Math.min(1,1-escape+notice);
  m.gazeY = mix(Math.min(1,(y-m.y)/11),-1,notice*(1-fly));
  const size = 1+.11*Math.sin(angle*9);
  const seen = 1-pulse(t,2.72,2.82,3.42,3.69);
  pop(n.glow,x,y,seen*size);
  pop(n.dust,x-4.4,y+4.7,seen*(.55+.32*Math.cos(angle*9)));
  pop(n.clap,-3.5,h+1,pulse(t,2.76,2.84,2.95,3.14));
}

// 踩奶时两只前爪交换承重，一只伸扁，另一只抬起来。小星星从压下去的爪尖弹出。
function stars({n,h},m,t) {
  const kneel = pulse(t,.76,1.34,5.85,6.64);
  const p = (t-1.35)/1.13;
  const sway = Math.cos(tau*p), press = Math.sin(tau*p);
  m.walk = 1-kneel;
  m.knead = press*kneel;
  m.hips = 1.62*kneel;
  m.chest = kneel*(.9-.91*Math.cos(2*tau*p));
  m.arch = (2.51+1.63*sway)*kneel;
  m.curl = .05*kneel;
  m.wag = -3.5*sway*kneel;
  m.x += .97*sway*kneel;
  m.y += (.89-.68*Math.cos(2*tau*(p-.05)))*kneel;
  m.tilt += (-4-4.5*press)*kneel;
  m.ear = (3.42*sway-11)*kneel;
  m.gazeY = kneel;
  m.smile = kneel;
  m.close = pulse(t,1.27,1.71,5.22,5.87);
  const stamp = Math.abs(press);
  pop(n.press,press>0?5.1:16,h+(press>0?7.1:6.7),kneel*ease(.67,.99,stamp));
  pop(n.purr,m.x-14,m.y-4,kneel*(.68-.24*Math.cos(2*tau*p)),m.tilt);

  function float(node,offset,left) {
    const raw = p-offset, f = raw-Math.floor(raw);
    const opacity = pulse(f,0,.16,.65,.98)*pulse(t,1.42,1.58,5.64,6.55);
    const x = (left?5:16)-(left?26:30)*ease(0,.72,f);
    const y = h+7+(left?2:4)*Math.sin(Math.PI*f)-(left?29:17)*f*f;
    pop(node,x,y,opacity*(left ? .98 : .74),mix(-26,34,f)*(left?1:-1));
  }
  float(n.starA,.19,true);
  float(n.starB,.69,false);
}

function sleep({n},m,t) {
  const tired = pulse(t,.53,1.48,5.03,5.27);
  const stretch = pulse(t,.97,1.67,1.96,2.64);
  const yawn = pulse(t,1.14,1.68,1.96,2.37);
  const nap = pulse(t,2.07,2.76,4.99,5.32);
  const doze = pulse(t,2.25,2.63,4.97,5.27);
  const snap = pulse(t,5,5.2,5.23,5.51);
  const bounce = pulse(t,5.33,5.53,5.6,5.88);
  const awake = pulse(t,4.99,5.18,5.84,6.42);
  const breath = Math.cos(tau*(t-2.88)/1.03);
  m.walk = 1-pulse(t,.68,1.42,5.91,6.77);
  m.chest = 1.3*stretch+1.44*nap-2.93*snap;
  m.hips = -4.19*stretch+1.72*nap-2*snap;
  m.arch = -1.42*stretch+(2.42-.95*breath)*nap+4.2*snap;
  m.fold = nap;
  m.reach = 9.42*stretch;
  m.raise = -1.27*stretch;
  m.curl = pulse(t,1.81,2.78,5.02,5.34);
  m.wag = -3.21*stretch+3.45*awake*Math.sin((t-5.1)*tau*3);
  m.fluff = awake;
  m.x -= 1.21*stretch+1.87*nap;
  m.y += tired*1.26-1.71*yawn+(4.01+.45*breath)*nap-2.66*snap+1.1*bounce;
  m.ear = -21*nap-11.21*yawn+8*awake;
  m.tilt += 6*yawn-6.5*nap-4.44*snap+4*bounce;
  m.close = pulse(t,.77,1.17,5,5.14)+pulse(t,5.77,5.87,5.9,6.05);
  m.surprise = awake;
  m.gazeX = -.62*awake;
  m.gazeY = -yawn*.67;
  place(n.yawn,0,3.1,0,yawn,yawn);
  pop(n.pillow,m.x-.92,m.y+9.3,doze,-5);
  const size = pulse(t,2.62,3.21,4.96,5.04)*(1.08+.36*breath+.36*ease(4.18,4.98,t));
  pop(n.snot,m.x-1.7-5.74*size,m.y+4.2+4.8*size,size*.92);
  pop(n.burst,-2.3,16.8,pulse(t,4.97,5.11,5.16,5.39)*1.41,8);
  pop(n.startle,m.x,m.y-11.25,pulse(t,5.07,5.19,5.47,5.76),-10);
}

const choreograph = {light,stars,sleep};
function pose(cat) {
  const t = ((clock-cat.start)%cycle)/1000, step = t/1.2;
  const rock = Math.sin(tau*step);
  const m = {
    step,walk:1,chest:0,hips:0,arch:0,shift:0,reach:0,join:0,raise:0,knead:0,fold:0,wag:0,curl:0,
    x:9.85,y:-.25,tilt:0,ear:0,close:0,smile:0,surprise:0,gazeX:0,gazeY:0
  };
  choreograph[cat.action](cat,m,t);
  m.x += .64*rock*m.walk;
  m.y += .52*Math.cos(2*tau*(step-.1))*m.walk;
  m.tilt += 5.8*rock*m.walk;
  body(cat,m);
  expression(cat.n,m);
}

function fit(box) {
  const cat = cats.get(box);
  cat.w = box.offsetWidth;
  cat.h = box.offsetHeight;
  pose(cat);
}

    function addMessage([action,words],lead) {
  const row = library.content.querySelector('#black-letter').content.firstElementChild.cloneNode(true);
  row.querySelector('.words').textContent = words;
  const box = row.querySelector('.bubble');
  const cat = box.querySelector('.cat');
  for (const other of actions) {
    if (other!==action) cat.querySelectorAll(`.for-${other}`).forEach(node => node.remove());
  }
  const n = {};
  for (const part of cat.querySelectorAll('[data-part]')) n[part.dataset.part] = part;
  cats.set(box,{action,n,start:clock - lead});

      return row
    }
    return {addMessage,fit,cats,pose,setTime(ms){clock=ms*7200/6720}}
  })();
// 《抱到你了》。同一只白熊，整段共用一套脸、身体和爪子。每条在创建时选好动作。
painters.polar=(()=>{
  const cats=new Map()
  const cycle=6720
  let clock=0
  const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
  const rise=(t,a,b)=>smooth((t-a)/(b-a))
  const pulse=(t,a,b,c,d)=>rise(t,a,b)-rise(t,c,d)
  const move=(node,x,y,angle=0,sx=1,sy=sx)=>node.setAttribute('transform',
    `translate(${x} ${y}) rotate(${angle}) scale(${sx} ${sy})`)
  // 冒出来的小猫借用她那一侧三份定稿的脸。小身子可以独立弓背、伸爪和甩尾。
  const heads={
    snow:'<g transform="translate(-5.3 0) scale(.54)"><use href="#snow-cheeks" stroke="var(--edge)" stroke-width="1.9" fill="white"/><use href="#snow-features"/><use href="#snow-puff"/></g>',
    grey:'<use href="#grey-mug" transform="translate(-5.6 0) scale(.56)"/>',
    black:'<use href="#black-kitten" transform="scale(.47)"/>'
  }
  function kitten(g,kind){
    g.setAttribute('class','guest-'+kind)
    g.innerHTML=`<g fill="var(--fur)" stroke="var(--edge)" stroke-width="1.05">
      <path data-part="tail" d="M3 6Q12 9 13 1" fill="none" stroke-width="3.65"/>
      <path data-part="tip" d="M3 6Q12 9 13 1" stroke="${kind==='grey'?'var(--silver)':'var(--fur)'}" stroke-width="1.62" fill="none"/>
      <path d="M-5 2Q-10 11 0 11Q10 11 5 2Z"/>
      <ellipse data-part="pawL" rx="2.25" ry="2.9"/><ellipse data-part="pawR" rx="2.25" ry="2.9"/>
    </g><g data-part="kitFace">${heads[kind]}</g>`
  }
  function addMessage(kind,words,action){
    const row=library.content.querySelector('#polar-letter').content.firstElementChild.cloneNode(true)
    const box=row.querySelector('.bubble')
    row.querySelector('.words').textContent=words
    const trick=action
    const guest=row.querySelector('[data-part=guest]')
    if(trick==='hug'){
      row.classList.add('catching')
      kitten(guest,kind)
    }
    const n=Object.fromEntries([...row.querySelectorAll('[data-part]')].map(el=>[el.dataset.part,el]))
    for(const eye of [n.eyeL,n.eyeR]){
      eye.innerHTML='<path stroke="#51413b" stroke-width="1.47" fill="none"/><ellipse rx="1.35" ry="1.49" fill="#51413b"/>'
    }
    cats.set(box,{trick,n,phase:cats.size*1.8,start:clock})
    return row
  }
  function fit(box){
    const actor=cats.get(box)
    actor.w=box.offsetWidth
    actor.h=box.offsetHeight
    pose(actor)
  }
  function eye(el,x,open,smile){
    move(el,x,.3)
    const lid=el.firstElementChild
    lid.setAttribute('d',`M-1.92 0Q0 ${1.55-3.8*smile} 1.92 0`)
    lid.style.opacity=1-open
    move(el.lastElementChild,0,.2,0,1,Math.max(.01,open))
    el.lastElementChild.style.opacity=open
  }
  function forearm(el,side,reach,hold,idle){
    const tipX=12+reach*5.5-hold*6.72
    const tipY=3.35+idle-3.4*reach+5.7*hold
    // 从肩膀画到掌心，外沿和内沿一起弯曲。两掌合拢后压在小猫的前爪下沿。
    move(el,0,0,0,side,1)
    el.firstElementChild.setAttribute('d',`M15.3 ${-2.1-2.85*reach}
      C${18+4*reach} ${-1-4.3*reach} ${tipX+6.1} ${tipY-1.4} ${tipX+5.25} ${tipY+1.25}
      C${tipX+4.2} ${tipY+5.65} ${tipX-5.5} ${tipY+4.9} ${tipX-5.4} ${tipY}
      Q${tipX-5.2} ${tipY-2.5} ${tipX-2.8} ${tipY-3.4}
      Q${tipX-1.8+4*hold} ${tipY-3.85} ${10.7+.6*reach+1.8*hold} ${tipY-4.2-2.7*hold+5*reach}`)
    move(el.lastElementChild,tipX,tipY,hold*9)
  }
  function pounce(n,t,hug,cx){
    n.guest.style.visibility=t>1.14&&t<5.8?'visible':'hidden'
    if(t<=1.14 || t>=5.8)return
    const pop=rise(t,1.14,1.49),coil=pulse(t,1.55,1.76,1.76,1.92)
    const jump=rise(t,1.76,2.43),arc=4*jump*(1-jump)
    const squash=pulse(t,2.31,2.46,2.46,2.73)
    const drop=rise(t,5.29,5.8),size=1.12*pop*(1-drop)
    const tuck=pulse(t,2.77,3.19,4.6,5.18)
    move(n.guest,cx+31-5*(1-pop)-31*jump,11-7*pop+2*coil-4.1*jump-9.8*arc+2*squash+drop*6-.35*tuck,
      -21*(1-jump)-14*arc+2.6*tuck,size*(1+.09*coil+.14*squash),size*(1-.22*coil-.18*squash))
    const tail='M3 6Q11 10 13 '+(2+2.8*Math.sin(10*t)-3.6*arc)+'q1-3-1.6-4'
    for(const path of [n.tail,n.tip])path.setAttribute('d',tail)
    move(n.kitFace,0,-.9*tuck,5*Math.sin(3*t)*hug-7*tuck)
    for(const [paw,sign] of [[n.pawL,-1],[n.pawR,1]]){
      move(paw,sign*(4.2+2.8*arc),6.6-3*arc-.9*hug,sign*(-14+35*arc))
    }
  }

  function hindPaws(n,h,t,phase,catchCat){
    // 脚跟接在肚皮的收笔处。接住猫时，藏在后面的脚先翘起，近脚跟上。
    const stretch=pulse((t+phase)%6.72,3.72,4.36,4.52,5.34)
    const far=catchCat?pulse(t,2.3,2.55,2.66,3.28):0
    const near=catchCat?pulse(t,2.38,2.63,2.71,3.4):0
    move(n.farFoot,5-9.2*far,h-10-2.5*far,22*far)
    const x=-1.75-1.45*stretch-1.25*near,y=h-4.2-2.3*stretch-3.6*near
    n.hind.setAttribute('d',`M5 ${h-7.4}
      Q2.7 ${h-6} ${x+2.2} ${y-3.35}
      C${x-2} ${y-6.3} ${x-6.4} ${y-1.2} ${x-3.55} ${y+1.95}
      Q${x-1.6} ${h+.4} 11 ${h}`)
    move(n.pads,x,y,-38+16*stretch+25*near)
  }
  function pose({w,h,trick,n,phase,start}){
    const t=(clock-start)%cycle/1000,angle=t/6.72*2*Math.PI
    const catchCat=trick==='hug', which=trick==='peek', nap=trick==='nap'
    const breath=Math.sin(2*angle+phase)
    const wake=catchCat?pulse(t,.84,1.47,5.02,5.88):0
    const reach=catchCat?pulse(t,1.64,2.12,2.24,2.58):0
    const hit=catchCat?pulse(t,2.27,2.48,2.48,2.85):0
    const hold=catchCat?pulse(t,2.27,2.65,5.12,5.65):0
    const nuzzle=catchCat?pulse(t,2.82,3.4,4.58,5.22):0
    const peek=which?pulse(t,.54,.95,2.03,2.34):0
    const yaw=trick==='yawn'?pulse(t,3.6,4.35,4.65,5.26):0
    const smile=catchCat?pulse(t,2.29,2.59,4.98,5.53):0
    const lift=wake+rise(t,1.57,2.13)*wake*7.35+peek*2.3+yaw*3.8
    const cx=w-13+peek*1.1-2.7*reach
    const cy=-5.9+.5*breath-lift-1.3*reach+1.45*hit+1.2*nuzzle
    const tilt=-2.3+1.15*breath+6.2*peek+7*reach-5*nuzzle+3.5*yaw+(nap?3:0)
    const a=tilt*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a)
    const p=(x,y)=>`${cx+x*cos-y*sin} ${cy+x*sin+y*cos}`
    // 脸和背是同一条曲线。只延长肚皮和背的中段，短句也保留相同的头宽。
    n.body.setAttribute('d',`M0 12
      Q0 ${-.3+breath*.44} 12 ${-.5+breath*.44}
      C${cx-38} ${-1.3+breath*.77} ${cx-19} .55 ${p(-15.45,1.1)}
      C${p(-15.2,-6.7)} ${p(-8,-10.2)} ${p(0,-10.2)}
      C${p(9.7,-10.2)} ${p(15.2,-5.7)} ${p(15.6,1.3)}
      C${p(16,6.5)} ${w+.3} 5 ${w+.3} 12
      V${h-10} Q${w+.5} ${h} ${w-11} ${h}
      C${w*.72} ${h+.48} ${w*.34} ${h+.48} 11 ${h}
      Q0 ${h} 0 ${h-10}Z`)
    move(n.rump,1,3.25,Math.sin(angle*4+phase)*4+hit*20)
    hindPaws(n,h,t,phase,catchCat)
    move(n.ears,cx,cy,tilt)
    const twitch=pulse(t,.31,.47,.47,.64)+pulse(t,.63,.76,.76,1.03)
    move(n.earL,-10.65,-6.35-1.55*twitch*(which||catchCat?1:0),-15-12*peek)
    move(n.earR,10,-6.7-.6*reach,22+10*yaw)
    move(n.face,cx,cy,tilt)
    move(n.look,.42+1.53*peek+1.9*(wake-hold),.45-.85*yaw+.5*hold,0)
    const eyes=catchCat?pulse(t,1.02,1.26,2.19,2.36):0
    eye(n.eyeL,-6.1,eyes,smile)
    eye(n.eyeR,6.15,Math.max(eyes,peek),smile)
    move(n.yawn,0,4.72,0,Math.max(.01,yaw),Math.max(.01,yaw*1.2))
    n.mouth.style.opacity=1-yaw
    if(catchCat)pounce(n,t,hold,cx)
    move(n.arms,cx,.3-.55*lift+hold*2.2+1.1*hit+8.4*reach)
    forearm(n.armL,-1,reach,hold,.52*breath)
    forearm(n.armR,1,reach,hold,-.28*breath-.97*peek)
    const bloom=catchCat?pulse(t,2.78,3.13,4.02,4.64):0
    move(n.love,cx+21,cy-3.55-6*rise(t,2.86,4.67),11,bloom)
  }
  return {fit,addMessage,pose,cats,setTime(ms){clock=ms}}
})()

export {css,library,painters}
