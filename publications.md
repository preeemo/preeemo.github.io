---
layout: default
title: Publications
permalink: /publications/
---

# Publications

{% assign years = site.data.publications | group_by: "year" %}
{% for y in years %}
<h2>{{ y.name }}</h2>
<ul class="pubs">
{% for p in y.items %}{% include publication.html pub=p %}{% endfor %}
</ul>
{% endfor %}
