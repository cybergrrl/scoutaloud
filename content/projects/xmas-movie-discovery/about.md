+++
title = """About this project"""
template = "xmas-movie-about.html"
+++

## About this application

This is an ongoing project to help you discover new interesting Christmas movies. 

To build the database, I used many user-lists from [Letterboxd.com](https://letterboxd.com). I made an effort to only include high-quality lists that contain actual Christmas . As a Christmas film, I count any film that fulfils any of the following criteria:

- it is about Christmas directly (for example *A Christmas Carol*) or
- it plays out entirely or mostly over the Christmasor mostly over the Christmasor mostly over the Christmas season (for example *Die Hard*) or
- sometimes I will be generous and count a movie where pivotal scenes of the film are set at Christmas (for example *Little Women*) 

Just having a random scene with a Christmas tree or a Santa in the background is not enough. Having a Christmas release date is also not enough. And being a popular watch over the holiday season definitely does not count (good-bye *Harry Potter* films).

## Attribution

The information displayed for each film has been taken from [Letterboxd.com](https://letterboxd.com) (rating); and [TMDB](https://www.themoviedb.org/) (the rest). 

<div class="tmdb-attribution">

![TMDB Logo](/projects/xmas-movie-discovery/TMDB-logo.svg)

*The TMDB API was used but this site is not endorsed, certified, or otherwise approved by TMDB.*

</div>

I would like to thank all the folks over on Letterboxd who created Christmas movie lists.

Thanks also to [Toby](https://codepen.io/tobyj) on codepen who created the [twinkling christmas lights](https://codepen.io/tobyj/pen/QjvEex) on which i based my own adapted lights.

## How I built the app

To build the database, I first identified many Christmas movie lists on Letterboxd. 

I used python scripts to scrape those lists and get ratings and TMDB ID.

I used the TMDB API to get all the rest of the information displayed for each film, including poster, cast (top 10), description and more.

I enriched the data by adding more genres (no Christmas movie genre list is complete without "Hallmark", right? There are more, have fun discovering them.)

Finally, I used a Python script to create markdown files for my static site.

To enable search and sorting, I had to add some Javascript too.

## Last updated
8 Dec 2026
