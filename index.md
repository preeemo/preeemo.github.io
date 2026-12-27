---
layout: default
title: Home
---

# Hi, I'm Pietro

I'm a wireless engineer and open source enthusiast, and a PhD student with the [IoT Lab](https://www.iotlab.polimi.it/people/) research group at Politecnico di Milano. My work focuses on 5G positioning and cooperative localization for connected vehicles.

## Recent publications

<ul class="pubs">
{% for p in site.data.publications limit: 3 %}{% include publication.html pub=p %}{% endfor %}
</ul>

[All publications]({{ '/publications/' | relative_url }})

## Contacts

<dl class="profiles">
  <div><dt>Email</dt><dd>name.surname[at]polimi.it</dd></div>
{%- for x in site.data.profiles %}{% if x.url %}
  <div><dt>{{ x.name }}</dt><dd><a href="{{ x.url }}" rel="me">{{ x.label }}</a></dd></div>
{%- endif %}{% endfor %}
</dl>

## Listening

{% include listening.html limit=5 %}

{% include watching.html limit=5 %}
