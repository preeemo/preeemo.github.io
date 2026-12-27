---
layout: default
title: Misc
permalink: /misc/
---

# Misc

Things I find interesting that have little to do with work.

{% include suggest.html %}

{% for m in site.data.misc %}
<article>
<h2>{% if m.url %}<a href="{{ m.url }}">{{ m.title | escape }}</a>{% else %}{{ m.title | escape }}{% endif %}</h2>
{{ m.text | markdownify }}
</article>
{% endfor %}

## Listening

{% include listening.html limit=20 %}

{% include watching.html limit=20 %}
