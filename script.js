"use strict";

document.documentElement.dataset.js = "ready";
const year = document.querySelector("#year");
if (year) year.textContent = new Date().getFullYear();
