// powiększanie screenów po kliknięciu
let screeny = document.querySelectorAll(".screen");

for (let i = 0; i < screeny.length; i++) {
    screeny[i].onclick = function () {
        document.getElementById("duzy").src = this.src;
        document.getElementById("powiekszenie").style.display = "flex";
    };
}

function zamknij() {
    document.getElementById("powiekszenie").style.display = "none";
}
