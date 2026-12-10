// Loading screen layout check: shows the #wload cover (same markup as main.js waitWorld) at 45% and screenshots it at the viewport size.
await p.waitForTimeout(1500);
await p.evaluate(async () => { const src = await (await fetch('/js/main.js')).text(), m = src.match(/cov\.innerHTML = '([^']*(?:'[^;]*?)*?)';/); const cov = document.createElement('div'); cov.id = 'wload';
  cov.innerHTML = m ? eval("'" + m[1] + "'") : 'markup not found'; document.body.appendChild(cov); cov.style.display = 'block';
  document.getElementById('wloadB').style.width = '45%'; document.getElementById('wloadP').textContent = '45%'; document.getElementById('wloadT').innerHTML = '<i>Tip:</i> Carrying too much slows you down. Leave what you can come back for.'; });
await p.waitForTimeout(1200);
