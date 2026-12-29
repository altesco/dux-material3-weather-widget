.pragma library

// Exact port of Google AndroidX androidx.graphics.shapes.RoundedPolygon
// and androidx.compose.material3.MaterialShapes geometry definitions.

var DISTANCE_EPSILON = 1e-4;

function pt(x, y) {
    return { x: x, y: y };
}

function add(a, b) { return pt(a.x + b.x, a.y + b.y); }
function sub(a, b) { return pt(a.x - b.x, a.y - b.y); }
function mul(a, s) { return pt(a.x * s, a.y * s); }
function div(a, s) { return pt(a.x / s, a.y / s); }
function dot(a, b) { return a.x * b.x + a.y * b.y; }
function dist(x, y) { return Math.sqrt(x * x + y * y); }
function len(a) { return dist(a.x, a.y); }
function rotate90(a) { return pt(-a.y, a.x); }

function directionVector(x, y) {
    var d = dist(x, y);
    if (d < DISTANCE_EPSILON) return pt(0, 0);
    return pt(x / d, y / d);
}

function getDirection(a) {
    return directionVector(a.x, a.y);
}

function interpolatePt(a, b, t) {
    return pt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
}

function rotatePoint(p, angleDeg, center) {
    var c = center || pt(0, 0);
    var a = angleDeg * Math.PI / 180.0;
    var ox = p.x - c.x;
    var oy = p.y - c.y;
    var ca = Math.cos(a);
    var sa = Math.sin(a);
    return pt(ox * ca - oy * sa + c.x, ox * sa + oy * ca + c.y);
}

function cubic(a0x, a0y, c0x, c0y, c1x, c1y, a1x, a1y) {
    return {
        a0x: a0x, a0y: a0y,
        c0x: c0x, c0y: c0y,
        c1x: c1x, c1y: c1y,
        a1x: a1x, a1y: a1y
    };
}

function straightLine(x0, y0, x1, y1) {
    return cubic(
        x0, y0,
        x0 + (x1 - x0) / 3.0, y0 + (y1 - y0) / 3.0,
        x0 + 2.0 * (x1 - x0) / 3.0, y0 + 2.0 * (y1 - y0) / 3.0,
        x1, y1
    );
}

function reverseCubic(c) {
    return cubic(c.a1x, c.a1y, c.c1x, c.c1y, c.c0x, c.c0y, c.a0x, c.a0y);
}

function perpendicularDistance(p, c, q) {
    return dist(p.x - c.x, p.y - c.y);
}

function circularArc(cx, cy, x0, y0, x1, y1) {
    var p0d = directionVector(x0 - cx, y0 - cy);
    var p1d = directionVector(x1 - cx, y1 - cy);
    var rotatedP0 = rotate90(p0d);
    var rotatedP1 = rotate90(p1d);
    var clockwise = dot(rotatedP0, pt(x1 - cx, y1 - cy)) >= 0;
    var cosa = dot(p0d, p1d);
    if (cosa > 0.999) return straightLine(x0, y0, x1, y1);
    var k = dist(x0 - cx, y0 - cy) * 4.0 / 3.0 *
        (Math.sqrt(2.0 * (1.0 - cosa)) - Math.sqrt(1.0 - cosa * cosa)) / (1.0 - cosa) *
        (clockwise ? 1.0 : -1.0);
    return cubic(
        x0, y0,
        x0 + rotatedP0.x * k, y0 + rotatedP0.y * k,
        x1 - rotatedP1.x * k, y1 - rotatedP1.y * k,
        x1, y1
    );
}

function lineIntersection(p0, d0, p1, d1) {
    var rotatedD1 = rotate90(d1);
    var den = dot(d0, rotatedD1);
    if (Math.abs(den) < DISTANCE_EPSILON) return null;
    var num = dot(sub(p1, p0), rotatedD1);
    if (Math.abs(den) < DISTANCE_EPSILON * Math.abs(num)) return null;
    return add(p0, mul(d0, num / den));
}

function createRoundedCorner(p0, p1, p2, rounding) {
    var v01 = sub(p0, p1);
    var v21 = sub(p2, p1);
    var d01 = len(v01);
    var d21 = len(v21);
    var cornerRadius = rounding ? rounding.radius : 0;
    var smoothing = rounding ? rounding.smoothing : 0;

    if (d01 <= 0 || d21 <= 0) {
        return {
            p0: p0, p1: p1, p2: p2,
            d1: pt(0, 0), d2: pt(0, 0),
            cornerRadius: 0, smoothing: 0,
            expectedRoundCut: 0, expectedCut: 0
        };
    }

    var d1 = div(v01, d01);
    var d2 = div(v21, d21);
    var cosAngle = dot(d1, d2);
    var sinAngle = Math.sqrt(Math.max(0, 1.0 - cosAngle * cosAngle));
    var expectedRoundCut = sinAngle > 1e-3
        ? cornerRadius * (cosAngle + 1.0) / sinAngle
        : 0;
    var expectedCut = (1.0 + smoothing) * expectedRoundCut;

    return {
        p0: p0, p1: p1, p2: p2,
        d1: d1, d2: d2,
        cornerRadius: cornerRadius,
        smoothing: smoothing,
        expectedRoundCut: expectedRoundCut,
        expectedCut: expectedCut
    };
}

function actualSmoothing(rc, allowedCut) {
    if (allowedCut > rc.expectedCut) return rc.smoothing;
    if (allowedCut > rc.expectedRoundCut && (rc.expectedCut - rc.expectedRoundCut) > 1e-6) {
        return rc.smoothing * (allowedCut - rc.expectedRoundCut) / (rc.expectedCut - rc.expectedRoundCut);
    }
    return 0;
}

function computeFlankingCurve(actualRoundCut, actualSmooth, corner, sideStart,
    circleIntersection, otherCircleIntersection, circleCenter, actualR) {
    var sideDir = getDirection(sub(sideStart, corner));
    var curveStart = add(corner, mul(sideDir, actualRoundCut * (1.0 + actualSmooth)));
    var p = interpolatePt(circleIntersection, mul(add(circleIntersection, otherCircleIntersection), 0.5), actualSmooth);
    var curveEnd = add(circleCenter, mul(directionVector(p.x - circleCenter.x, p.y - circleCenter.y), actualR));
    var circleTangent = rotate90(sub(curveEnd, circleCenter));
    var anchorEnd = lineIntersection(sideStart, sideDir, curveEnd, circleTangent) || circleIntersection;
    var anchorStart = div(add(curveStart, mul(anchorEnd, 2.0)), 3.0);
    return cubic(curveStart.x, curveStart.y, anchorStart.x, anchorStart.y,
        anchorEnd.x, anchorEnd.y, curveEnd.x, curveEnd.y);
}

function getCornerCubics(rc, allowedCut0, allowedCut1) {
    var allowedCut = Math.min(allowedCut0, allowedCut1);
    if (rc.expectedRoundCut < DISTANCE_EPSILON ||
        allowedCut < DISTANCE_EPSILON ||
        rc.cornerRadius < DISTANCE_EPSILON) {
        return [straightLine(rc.p1.x, rc.p1.y, rc.p1.x, rc.p1.y)];
    }

    var actualRoundCut = Math.min(allowedCut, rc.expectedRoundCut);
    var s0 = actualSmoothing(rc, allowedCut0);
    var s1 = actualSmoothing(rc, allowedCut1);
    var actualR = rc.cornerRadius * actualRoundCut / rc.expectedRoundCut;
    var centerDistance = Math.sqrt(actualR * actualR + actualRoundCut * actualRoundCut);
    var center = add(rc.p1, mul(getDirection(div(add(rc.d1, rc.d2), 2.0)), centerDistance));
    var ci0 = add(rc.p1, mul(rc.d1, actualRoundCut));
    var ci2 = add(rc.p1, mul(rc.d2, actualRoundCut));

    var flanking0 = computeFlankingCurve(actualRoundCut, s0, rc.p1, rc.p0, ci0, ci2, center, actualR);
    var flanking2 = reverseCubic(computeFlankingCurve(actualRoundCut, s1, rc.p1, rc.p2, ci2, ci0, center, actualR));

    return [
        flanking0,
        circularArc(center.x, center.y, flanking0.a1x, flanking0.a1y, flanking2.a0x, flanking2.a0y),
        flanking2
    ];
}

function rounding(radius, smoothing) {
    return { radius: radius || 0, smoothing: smoothing || 0 };
}

function buildRoundedPolygon(vertices, defaultRounding, perVertexRounding) {
    var n = vertices.length / 2;
    var roundedCorners = [];
    for (var i = 0; i < n; i++) {
        var r = perVertexRounding ? perVertexRounding[i] : defaultRounding;
        var prev = ((i + n - 1) % n) * 2;
        var next = ((i + 1) % n) * 2;
        roundedCorners.push(createRoundedCorner(
            pt(vertices[prev], vertices[prev + 1]),
            pt(vertices[i * 2], vertices[i * 2 + 1]),
            pt(vertices[next], vertices[next + 1]),
            r
        ));
    }

    var cutAdjusts = [];
    for (var j = 0; j < n; j++) {
        var nj = (j + 1) % n;
        var expectedRoundCut = roundedCorners[j].expectedRoundCut + roundedCorners[nj].expectedRoundCut;
        var expectedCut = roundedCorners[j].expectedCut + roundedCorners[nj].expectedCut;
        var sideSize = dist(vertices[j * 2] - vertices[nj * 2], vertices[j * 2 + 1] - vertices[nj * 2 + 1]);
        if (expectedRoundCut > sideSize && expectedRoundCut > 0) {
            cutAdjusts.push([sideSize / expectedRoundCut, 0]);
        } else if (expectedCut > sideSize && (expectedCut - expectedRoundCut) > 0) {
            cutAdjusts.push([1.0, (sideSize - expectedRoundCut) / (expectedCut - expectedRoundCut)]);
        } else {
            cutAdjusts.push([1.0, 1.0]);
        }
    }

    var corners = [];
    for (var k = 0; k < n; k++) {
        var adj0 = cutAdjusts[(k + n - 1) % n];
        var adj1 = cutAdjusts[k];
        var allowed0 = roundedCorners[k].expectedRoundCut * adj0[0] +
            (roundedCorners[k].expectedCut - roundedCorners[k].expectedRoundCut) * adj0[1];
        var allowed1 = roundedCorners[k].expectedRoundCut * adj1[0] +
            (roundedCorners[k].expectedCut - roundedCorners[k].expectedRoundCut) * adj1[1];
        corners.push(getCornerCubics(roundedCorners[k], allowed0, allowed1));
    }

    var cubics = [];
    for (var m = 0; m < n; m++) {
        var nm = (m + 1) % n;
        var cList = corners[m];
        for (var ci = 0; ci < cList.length; ci++) {
            cubics.push(cList[ci]);
        }
        var lastC = cList[cList.length - 1];
        var firstNext = corners[nm][0];
        cubics.push(straightLine(lastC.a1x, lastC.a1y, firstNext.a0x, firstNext.a0y));
    }

    return cubics;
}

function regularPolygonVertices(numVertices, radius, rotationDeg) {
    var verts = [];
    var rotRad = (rotationDeg || 0) * Math.PI / 180.0;
    for (var i = 0; i < numVertices; i++) {
        var a = rotRad + (2.0 * Math.PI * i) / numVertices;
        verts.push(Math.cos(a) * radius, Math.sin(a) * radius);
    }
    return verts;
}

function starVertices(numVerticesPerRadius, radius, innerRadius, rotationDeg) {
    var verts = [];
    var rotRad = (rotationDeg || 0) * Math.PI / 180.0;
    var step = Math.PI / numVerticesPerRadius;
    for (var i = 0; i < numVerticesPerRadius; i++) {
        var aOuter = rotRad + step * (2 * i);
        var aInner = rotRad + step * (2 * i + 1);
        verts.push(Math.cos(aOuter) * radius, Math.sin(aOuter) * radius);
        verts.push(Math.cos(aInner) * innerRadius, Math.sin(aInner) * innerRadius);
    }
    return verts;
}

function doRepeat(points, reps, center, mirroring) {
    var out = [];
    if (mirroring) {
        var angles = [];
        var distances = [];
        for (var idx = 0; idx < points.length; idx++) {
            var d = sub(points[idx].o, center);
            angles.push(Math.atan2(d.y, d.x) * 180.0 / Math.PI);
            distances.push(len(d));
        }
        var actualReps = reps * 2;
        var sectionAngle = 360.0 / actualReps;
        for (var r = 0; r < actualReps; r++) {
            for (var p = 0; p < points.length; p++) {
                var i = (r % 2 === 0) ? p : (points.length - 1 - p);
                if (i > 0 || r % 2 === 0) {
                    var aDeg = sectionAngle * r +
                        ((r % 2 === 0) ? angles[i] : (sectionAngle - angles[i] + 2.0 * angles[0]));
                    var a = aDeg * Math.PI / 180.0;
                    out.push({
                        o: pt(Math.cos(a) * distances[i] + center.x, Math.sin(a) * distances[i] + center.y),
                        r: points[i].r
                    });
                }
            }
        }
    } else {
        var np = points.length;
        for (var k = 0; k < np * reps; k++) {
            var src = points[k % np];
            var ang = Math.floor(k / np) * 360.0 / reps;
            out.push({
                o: rotatePoint(src.o, ang, center),
                r: src.r
            });
        }
    }
    return out;
}

function buildCustomPolygon(pnr, reps, center, mirroring) {
    var actualPoints = doRepeat(pnr, reps, center || pt(0.5, 0.5), !!mirroring);
    var verts = [];
    var perVtx = [];
    for (var i = 0; i < actualPoints.length; i++) {
        verts.push(actualPoints[i].o.x, actualPoints[i].o.y);
        perVtx.push(actualPoints[i].r);
    }
    return buildRoundedPolygon(verts, null, perVtx);
}

// Compute tight axis-aligned bounding box of a list of cubic curves
// by sampling each cubic uniformly (accurate and fast for static shapes).
function computeBounds(cubics) {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    var samples = 16;
    for (var i = 0; i < cubics.length; i++) {
        var c = cubics[i];
        for (var s = 0; s <= samples; s++) {
            var t = s / samples;
            var mt = 1.0 - t;
            var mt2 = mt * mt;
            var t2 = t * t;
            var x = mt2 * mt * c.a0x + 3 * mt2 * t * c.c0x + 3 * mt * t2 * c.c1x + t2 * t * c.a1x;
            var y = mt2 * mt * c.a0y + 3 * mt2 * t * c.c0y + 3 * mt * t2 * c.c1y + t2 * t * c.a1y;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
        }
    }
    return {
        minX: minX, minY: minY, maxX: maxX, maxY: maxY,
        width: maxX - minX, height: maxY - minY
    };
}

function normalizeAndScaleToSvg(cubics, width, height, padding) {
    var pad = padding || 0;
    var b = computeBounds(cubics);
    var availW = Math.max(1, width - pad * 2);
    var availH = Math.max(1, height - pad * 2);
    var maxDim = Math.max(b.width, b.height, 1e-6);
    var scale = Math.min(availW, availH) / maxDim;
    var offsetX = (width - b.width * scale) / 2.0 - b.minX * scale;
    var offsetY = (height - b.height * scale) / 2.0 - b.minY * scale;

    // Filter out zero-length degenerate cubics so Qt 6 Shape.CurveRenderer
    // never trips on zero-tangent curves.
    var active = [];
    for (var i = 0; i < cubics.length; i++) {
        var c = cubics[i];
        var d0 = dist(c.c0x - c.a0x, c.c0y - c.a0y);
        var d1 = dist(c.c1x - c.a0x, c.c1y - c.a0y);
        var d2 = dist(c.a1x - c.a0x, c.a1y - c.a0y);
        if (d0 * scale > 0.01 || d1 * scale > 0.01 || d2 * scale > 0.01) {
            active.push(c);
        }
    }
    if (active.length === 0) return "";

    var f = function(v) { return v.toFixed(3); };
    var first = active[0];
    var d = "M " + f(first.a0x * scale + offsetX) + " " + f(first.a0y * scale + offsetY);
    for (var j = 0; j < active.length; j++) {
        var k = active[j];
        d += " C " +
            f(k.c0x * scale + offsetX) + " " + f(k.c0y * scale + offsetY) + ", " +
            f(k.c1x * scale + offsetX) + " " + f(k.c1y * scale + offsetY) + ", " +
            f(k.a1x * scale + offsetX) + " " + f(k.a1y * scale + offsetY);
    }
    d += " Z";
    return d;
}

// Superellipse / Android Squircle path (continuous curvature, n = 4.0)
function buildSquircleSvg(width, height, padding) {
    var pad = padding || 0;
    var w = Math.max(1, width - pad * 2);
    var h = Math.max(1, height - pad * 2);
    var size = Math.min(w, h);
    var cx = width / 2.0;
    var cy = height / 2.0;
    var r = size / 2.0;
    var n = 4.0;
    var steps = 96;
    var d = "";
    for (var i = 0; i < steps; i++) {
        var theta = (i / steps) * 2.0 * Math.PI;
        var ct = Math.cos(theta);
        var st = Math.sin(theta);
        var x = cx + r * (ct >= 0 ? 1 : -1) * Math.pow(Math.abs(ct), 2.0 / n);
        var y = cy + r * (st >= 0 ? 1 : -1) * Math.pow(Math.abs(st), 2.0 / n);
        d += (i === 0 ? "M " : " L ") + x.toFixed(3) + " " + y.toFixed(3);
    }
    return d + " Z";
}

function buildCircleSvg(width, height, padding) {
    var pad = padding || 0;
    var r = Math.max(1, Math.min(width, height) / 2.0 - pad);
    var cx = width / 2.0;
    var cy = height / 2.0;
    var k = 0.5522847498307936 * r;
    var f = function(v) { return v.toFixed(3); };
    return "M " + f(cx + r) + " " + f(cy) +
        " C " + f(cx + r) + " " + f(cy + k) + ", " + f(cx + k) + " " + f(cy + r) + ", " + f(cx) + " " + f(cy + r) +
        " C " + f(cx - k) + " " + f(cy + r) + ", " + f(cx - r) + " " + f(cy + k) + ", " + f(cx - r) + " " + f(cy) +
        " C " + f(cx - r) + " " + f(cy - k) + ", " + f(cx - k) + " " + f(cy - r) + ", " + f(cx) + " " + f(cy - r) +
        " C " + f(cx + k) + " " + f(cy - r) + ", " + f(cx + r) + " " + f(cy - k) + ", " + f(cx + r) + " " + f(cy) + " Z";
}

// Cached normalized cubics for exact Google MaterialShapes
var _cache = {};

function getCubicsForShape(shapeName) {
    var key = shapeName || "circle";
    if (_cache[key]) return _cache[key];

    var cubics = null;
    if (key === "rounded_square") {
        // Official MaterialShapes.Square: RoundedPolygon.rectangle(1f, 1f, CornerRounding(0.3f))
        cubics = buildRoundedPolygon(
            [-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5],
            rounding(0.3, 0.0),
            null
        );
    } else if (key === "square") {
        // Sharp square (straight corners)
        cubics = buildRoundedPolygon(
            [-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5],
            rounding(0.0, 0.0),
            null
        );
    } else if (key === "hexagon") {
        // Pointy-top Material rounded hexagon (rotated -90 deg: top & bottom points)
        cubics = buildRoundedPolygon(
            regularPolygonVertices(6, 1.0, -90),
            rounding(0.10, 0.0),
            null
        );
    } else if (key === "cookie") {
        // Official MaterialShapes.Cookie9Sided:
        // RoundedPolygon.star(numVerticesPerRadius = 9, innerRadius = 0.8f, rounding = CornerRounding(0.5f)).transformed(rotateNeg90)
        cubics = buildRoundedPolygon(
            starVertices(9, 1.0, 0.8, -90),
            rounding(0.5, 0.0),
            null
        );
    } else if (key === "clover") {
        // Official MaterialShapes.Clover4Leaf:
        // customPolygon([PointNRound(Offset(0.500, 0.074)), PointNRound(Offset(0.725, -0.099), CornerRounding(0.476))], reps=4, mirroring=true)
        cubics = buildCustomPolygon(
            [
                { o: pt(0.500, 0.074), r: rounding(0.0, 0.0) },
                { o: pt(0.725, -0.099), r: rounding(0.476, 0.0) }
            ],
            4,
            pt(0.5, 0.5),
            true
        );
    } else if (key === "cookie4") {
        // Official MaterialShapes.Cookie4Sided:
        cubics = buildCustomPolygon(
            [
                { o: pt(1.237, 1.236), r: rounding(0.258, 0.0) },
                { o: pt(0.500, 0.918), r: rounding(0.233, 0.0) }
            ],
            4,
            pt(0.5, 0.5),
            false
        );
    } else if (key === "soft_burst") {
        // Official MaterialShapes.SoftBurst:
        cubics = buildCustomPolygon(
            [
                { o: pt(0.193, 0.277), r: rounding(0.053, 0.0) },
                { o: pt(0.176, 0.055), r: rounding(0.053, 0.0) }
            ],
            10,
            pt(0.5, 0.5),
            false
        );
    } else if (key === "sunny") {
        // Official MaterialShapes.Sunny:
        // RoundedPolygon.star(numVerticesPerRadius = 8, innerRadius = 0.8f, rounding = CornerRounding(0.15f))
        cubics = buildRoundedPolygon(
            starVertices(8, 1.0, 0.8, 0),
            rounding(0.15, 0.0),
            null
        );
    } else if (key === "pentagon") {
        // Official MaterialShapes.Pentagon:
        cubics = buildCustomPolygon(
            [
                { o: pt(0.500, -0.009), r: rounding(0.172, 0.0) },
                { o: pt(1.030, 0.365), r: rounding(0.164, 0.0) },
                { o: pt(0.828, 0.970), r: rounding(0.169, 0.0) }
            ],
            1,
            pt(0.5, 0.5),
            true
        );
    } else if (key === "diamond") {
        // Official MaterialShapes.Diamond:
        cubics = buildCustomPolygon(
            [
                { o: pt(0.500, 1.096), r: rounding(0.151, 0.524) },
                { o: pt(0.040, 0.500), r: rounding(0.159, 0.0) }
            ],
            2,
            pt(0.5, 0.5),
            false
        );
    } else if (key === "arch") {
        // Official MaterialShapes.Arch:
        // RoundedPolygon(numVertices = 4, perVertexRounding = [1, 1, 0.2, 0.2]).transformed(rotateNeg135)
        cubics = buildRoundedPolygon(
            regularPolygonVertices(4, 1.0, -135),
            null,
            [
                rounding(1.0, 0.0),
                rounding(1.0, 0.0),
                rounding(0.2, 0.0),
                rounding(0.2, 0.0)
            ]
        );
    } else if (key === "triangle") {
        // Official MaterialShapes.Triangle:
        cubics = buildRoundedPolygon(
            regularPolygonVertices(3, 1.0, -90),
            rounding(0.2, 0.0),
            null
        );
    } else if (key === "m3_button") {
        // Official MaterialShapes.Square used for the overlapping Play/Pause button
        cubics = buildRoundedPolygon(
            [-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5],
            rounding(0.30, 0.0),
            null
        );
    }

    if (cubics) _cache[key] = cubics;
    return cubics;
}

// Polar-resampled normalized rings (unit radius inside [-0.5, 0.5])
// for smooth, twist-free morphing between any two star-convex M3 shapes.
var _ringCache = {};
var RING_SAMPLES = 96;

function evalCubic(c, t) {
    var mt = 1.0 - t;
    var mt2 = mt * mt;
    var t2 = t * t;
    return pt(
        mt2 * mt * c.a0x + 3 * mt2 * t * c.c0x + 3 * mt * t2 * c.c1x + t2 * t * c.a1x,
        mt2 * mt * c.a0y + 3 * mt2 * t * c.c0y + 3 * mt * t2 * c.c1y + t2 * t * c.a1y
    );
}

function getPolarRing(shapeName) {
    var key = shapeName || "circle";
    if (_ringCache[key]) return _ringCache[key];

    var cubics = getCubicsForShape(key);
    if (!cubics || cubics.length === 0) {
        var circle = [];
        for (var ci = 0; ci < RING_SAMPLES; ci++) {
            var a = -Math.PI + (2.0 * Math.PI * ci) / RING_SAMPLES;
            circle.push(pt(Math.cos(a) * 0.5, Math.sin(a) * 0.5));
        }
        _ringCache[key] = circle;
        return circle;
    }

    var b = computeBounds(cubics);
    var maxDim = Math.max(b.width, b.height, 1e-6);
    var midX = (b.minX + b.maxX) / 2.0;
    var midY = (b.minY + b.maxY) / 2.0;

    // Sample contour densely around bounding-box center
    var polar = [];
    var perCubic = Math.max(6, Math.ceil(288 / cubics.length));
    for (var i = 0; i < cubics.length; i++) {
        var c = cubics[i];
        for (var s = 0; s < perCubic; s++) {
            var p = evalCubic(c, s / perCubic);
            var nx = (p.x - midX) / maxDim;
            var ny = (p.y - midY) / maxDim;
            polar.push({
                a: Math.atan2(ny, nx),
                r: Math.sqrt(nx * nx + ny * ny)
            });
        }
    }
    polar.sort(function(u, v) { return u.a - v.a; });

    // Resample onto uniform angular grid [-PI, PI) with circular wraparound
    var ring = [];
    var n = polar.length;
    var idx = 0;
    for (var k = 0; k < RING_SAMPLES; k++) {
        var theta = -Math.PI + (2.0 * Math.PI * k) / RING_SAMPLES;
        while (idx < n && polar[idx].a < theta) idx++;
        var prev = polar[(idx - 1 + n) % n];
        var next = polar[idx % n];
        var a0 = prev.a;
        var a1 = next.a;
        if (idx === 0) a0 -= 2.0 * Math.PI;
        if (idx === n) a1 += 2.0 * Math.PI;
        var span = a1 - a0;
        var frac = span > 1e-6 ? Math.max(0.0, Math.min(1.0, (theta - a0) / span)) : 0.0;
        var rad = prev.r + (next.r - prev.r) * frac;
        ring.push(pt(Math.cos(theta) * rad, Math.sin(theta) * rad));
    }

    _ringCache[key] = ring;
    return ring;
}

function getMorphSvgPath(fromShape, toShape, progress, width, height, padding) {
    if (width <= 0 || height <= 0) return "";
    var t = progress;
    if (t <= 0.001) return getSvgPath(fromShape, width, height, padding);
    if (t >= 0.999) return getSvgPath(toShape, width, height, padding);

    var rA = getPolarRing(fromShape);
    var rB = getPolarRing(toShape);
    var pad = padding || 0;
    var size = Math.max(1, Math.min(width, height) - pad * 2);
    var cx = width / 2.0;
    var cy = height / 2.0;
    var f = function(v) { return v.toFixed(2); };

    var d = "";
    for (var i = 0; i < RING_SAMPLES; i++) {
        var x = cx + (rA[i].x + (rB[i].x - rA[i].x) * t) * size;
        var y = cy + (rA[i].y + (rB[i].y - rA[i].y) * t) * size;
        d += (i === 0 ? "M " : " L ") + f(x) + " " + f(y);
    }
    return d + " Z";
}

// Android 16 Weather capsule/pill silhouette: rectangle 2.5:3.086 (H/W = 1.2343)
// with full semicircle caps, rotated +45 deg clockwise.
function buildPebbleSvg(width, height, padding) {
    var pad = padding || 0;
    var w = 2.5;
    var h = 3.086;
    var r = w / 2.0;
    var d = (h - w) / 2.0;
    var k = 0.5522847498307936 * r;
    var ca = Math.cos(Math.PI / 4.0);
    var sa = Math.sin(Math.PI / 4.0);
    var halfExtent = d * ca + r;
    var avail = Math.max(1, Math.min(width, height) - pad * 2);
    var s = (avail / 2.0) / halfExtent;
    var cx = width / 2.0;
    var cy = height / 2.0;

    function p(lx, ly) {
        return (cx + (lx * ca - ly * sa) * s).toFixed(3) + " " + (cy + (lx * sa + ly * ca) * s).toFixed(3);
    }

    return "M " + p(r, -d) +
        " L " + p(r, d) +
        " C " + p(r, d + k) + ", " + p(k, d + r) + ", " + p(0, d + r) +
        " C " + p(-k, d + r) + ", " + p(-r, d + k) + ", " + p(-r, d) +
        " L " + p(-r, -d) +
        " C " + p(-r, -d - k) + ", " + p(-k, -d - r) + ", " + p(0, -d - r) +
        " C " + p(k, -d - r) + ", " + p(r, -d - k) + ", " + p(r, -d) + " Z";
}

function getSvgPath(shapeName, width, height, padding) {
    if (width <= 0 || height <= 0) return "";
    var key = shapeName || "circle";
    if (key === "pebble") return buildPebbleSvg(width, height, padding);
    if (key === "circle") return buildCircleSvg(width, height, padding);
    if (key === "squircle") return buildSquircleSvg(width, height, padding);
    var cubics = getCubicsForShape(key);
    if (!cubics) return buildCircleSvg(width, height, padding);
    return normalizeAndScaleToSvg(cubics, width, height, padding);
}
