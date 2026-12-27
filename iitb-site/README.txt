Genvision 2027 website – plain HTML, CSS and JavaScript
=======================================================

What this is
------------
The public website of Genvision 2027 (Department of Biosciences and Bioengineering, IIT Bombay).
It is written only in HTML, CSS and plain JavaScript. There is no framework (no React, no Angular,
no jQuery), no build step and nothing to install. Every page is a normal .html file.

It can be placed in any folder (for example https://www.iitb.ac.in/genvision/) or on a subdomain.
All links between pages are relative, so nothing needs to change for a different folder.

Files
-----
  index.html, about.html, events.html, event.html, schedule.html, team.html, speakers.html,
  gallery.html, feedback.html, stay-food.html, speaker.html, contact.html – the pages
  css/          – stylesheets
  js/common.js  – header, menu, footer and loading of the website text
  js/pages/     – one small script per page
  js/defaults.js, js/icons.js – default text and the icons (as inline SVG)
  assets/       – logos
  data/site-data.json – a saved copy of the website text (see below)

Outside services the pages use
------------------------------
  https://genvision2027.onrender.com    – the website text, announcements and seat counts (read only),
                                          and the registration/login, student dashboard and game pages
  https://genvision-registration.onrender.com – registration form (link only)
  https://res.cloudinary.com            – photos and logos
  https://fonts.googleapis.com / fonts.gstatic.com – fonts
  https://www.google.com/maps           – map on the Contact page and footer

The pages read the website text from genvision2027.onrender.com each time they open, so changes made
by the organisers in their admin panel show up straight away without re-uploading files.
If that server cannot be reached, the pages use the saved copy in data/site-data.json instead.

Updating the saved copy (organisers)
------------------------------------
Open https://genvision2027.onrender.com/api/site-data – it downloads site-data.json.
Replace data/site-data.json with it. This is only needed if the IITB server blocks the link above.

Server settings needed
----------------------
None. Any static web server works. No rewrite rules are needed (event pages use event.html?e=<name>).
