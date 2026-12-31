"""Sample the ECG and its mist across a cycle boundary without depending on wall-clock timing."""

def check_pulse(link):
    samples = link.evaluate("""svg => {
      const layers = ['.pulseLight', '.heartGlow', '.pulseMist', '.heartMist'].map(c => svg.querySelector(c));
      const animations = layers.map(el => el.getAnimations()[0]);
      const times = animations.map(a => a.currentTime);
      const duration = animations[0].effect.getTiming().duration;
      const samples = [0,.25,.5,.6,.72,.8,.87,.96,1.25].map(f => {
        animations.forEach(a => a.currentTime = duration*f);
        return layers.flatMap(el => {
          const css = getComputedStyle(el);
          const pair = [Number(css.opacity), parseFloat(css.strokeDashoffset)];
          if (el.matches('.heartMist')) pair.push(parseFloat(css.filter.slice(5)));
          return pair;
        });
      });
      animations.forEach((a,i) => a.currentTime = times[i]);
      return samples;
    }""")
    start, wave, arrival, drawing, full, fading, late, rest, repeat = samples
    assert start[0] == start[2] == 0
    assert wave[0] > .9 and wave[2] == 0 and abs(wave[1]-5) < .01
    assert abs(arrival[1]+20) < .01 and arrival[3] == 50
    assert 0 < drawing[3] < 50 and full[3] == 0
    assert arrival[0] > drawing[0] > full[0] > fading[0] and fading[0] < .001
    assert full[2] > fading[2] > late[2] > rest[2] == 0
    assert rest[0] == 0 and abs(repeat[1]-wave[1]) < .01
    # The crisp line disappears but its mist widens and lingers into the next beat.
    assert full[6] > late[6] > rest[6] > start[6] > repeat[6] > 0
    assert full[8] < late[8] < rest[8] < start[8] < repeat[8]
    assert abs(repeat[5]-wave[5]) < .01 and abs(rest[5]+13) < .01
    assert link.evaluate("""svg => [...svg.querySelectorAll('.pulseMist > g')].every(g =>
        g.getAttribute('stroke-dasharray').split(' ').reduce((a,b)=>a+Number(b),0)===100)""")
    assert link.evaluate("""svg => ['.pulseTrace','.pulseHeart'].every(c =>
        getComputedStyle(svg.querySelector(c)).display === 'none')""")
