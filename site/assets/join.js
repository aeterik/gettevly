(function () {
  var form = document.getElementById('join');
  var err = document.getElementById('err');
  if (!form) return;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var email = form.email.value.trim();
    var country = form.country.value;
    var c = window.TEVLY || {};
    var thanks = function () {
      form.outerHTML = '<p class="done">Thank you. We will email you when Tevly opens.</p>';
    };
    if (!c.key || c.key.indexOf('PASTE') === 0) {
      window.location.href = 'mailto:hello@gettevly.com?subject=' + encodeURIComponent('Tevly waitlist') + '&body=' + encodeURIComponent('Please add ' + email + ' (' + country + ') to the Tevly waitlist.');
      return;
    }
    form.querySelector('button').disabled = true;
    fetch(c.url + '/rest/v1/waitlist', {
      method: 'POST',
      headers: { apikey: c.key, Authorization: 'Bearer ' + c.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ email: email, country: country }),
    }).then(function (r) {
      // 409 means she is already on the list, which is fine.
      if (r.ok || r.status === 409) thanks();
      else throw new Error(String(r.status));
    }).catch(function () {
      form.querySelector('button').disabled = false;
      err.hidden = false;
      err.textContent = 'That did not go through. Please try again, or email hello@gettevly.com.';
    });
  });
})();
