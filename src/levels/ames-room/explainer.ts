export const AMES_EXPLAINER = `
<p><b>The room was never a rectangle.</b> Its back wall runs diagonally: the left corner is twice as far
from the peephole as the right one, and the floor tilts down to the left. Every corner sits on the same
line of sight as the corner of a normal room, so from that one spot the image is identical.</p>

<p><b>One image, many rooms.</b> Your eye gets a flat image, and endless 3D shapes produce that same image.
The brain has to pick one, and it picks the likely one: rooms are boxes. To keep that belief it accepts
something stranger: two identical people of very different sizes.</p>

<p><b>Prior against evidence.</b> Helmholtz called this <i>unconscious inference</i>; today it's described as
Bayesian perception. The brain combines what it expects (the prior) with what arrives (the evidence).
Here the prior "rooms are rectangular" beats the prior "adults are about the same height".</p>

<p><b>Try it.</b> Go back to the peephole and drag <i>Distortion</i>. The room doesn't change at all; only the
people do. In code that's a single projective transform that slides each point along its own ray from the
eye: <code>P′ = E + (P − E) / (1 + m·(P − E))</code>. Lines stay lines and walls stay flat, so the room could
really be built.</p>

<p><b>History.</b> Adelbert Ames Jr., a lawyer turned painter turned vision scientist, built full-size rooms
like this in the 1940s as part of his "demonstrations in perception". Film-makers still use the same forced
perspective to make actors look giant or tiny on the same set.</p>
`;
