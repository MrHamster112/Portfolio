let score = 0;
let kliknięcie = 1;
let ostatniUpgrade = 0;
let clicksPerSecond = 0;
let secialUpgrade = 1;
let buttonsClickedManualy = 0;
let autoclick = null;
let uruchomionoAutomatyczneKlikanie = false; 
let czasMiędzyKliknięciami = 1000;
let upgradePrędkości1 = 0;
//combo
let combo = 1;
let combo_active = null;
let Combo_sekundy = null
const sound = new Audio("sounds/normal-click-sound.mp3");
const upgradeSound = new Audio("sounds/upgrade-click-sound.mp3");
function resetPage() 
{
  setTimeout(() => {
    location.reload();
  }, 4000);
  setTimeout(() => {
    result.innerHTML = "Reset strony za: 3";
  }, 1000);
  setTimeout(() => {
    result.innerHTML = "Reset strony za: 3, 2";
  }, 2000);
  setTimeout(() => {
    result.innerHTML = "Reset strony za: 3, 2, 1";
  }, 3000);
}
function buttonClicked() 
{
  let privacy = document.getElementById("privacyPolicy").checked;
  let wynik = document.getElementById("wynik");
  if (privacy == true) {
    const sound = new Audio("sounds/normal-click-sound.mp3");
    sound.play();
    result.innerHTML = "<br>";
    score += kliknięcie;
    wynik.innerHTML = `Clicks: ${score}`;
    let kliknięciehtml = document.getElementById('kliknięciehtml');
    kliknięciehtml.innerHTML = `Clicks per click: ${kliknięcie}`;
  } else {
    result.innerHTML = "Nie zaakceptowałeś polityki prywatności!";
    setTimeout(() => {
      result.innerHTML = "<br>";
    }, 4000);
    const errorSound = new Audio("sounds/error-sound.mp3");
    errorSound.play();
    }
}
function buyUpgrade(cena, numerUpgrade, tekst) 
{
  if (score >= cena) {
    const upgradeSound = new Audio("sounds/upgrade-click-sound.mp3");
    upgradeSound.play();
    kliknięcie += numerUpgrade;
    score -= cena;
    wynik.innerHTML = `Clicks: ${score}`;
    let kliknięciehtml = document.getElementById('kliknięciehtml');
    kliknięciehtml.innerHTML = `Clicks per click: ${kliknięcie}`;
    const upgradeButton = document.getElementById(`upgrade_button${numerUpgrade}`);
    upgradeButton.style.display = "none";
    let uprade_button_space = document.getElementById(`upgrade_button_space${numerUpgrade}`);
    uprade_button_space.innerHTML = tekst;
    if(numerUpgrade == 6)
    {
      ostatniUpgrade += 1;
    }
  } else {
    const errorSound = new Audio("sounds/error-sound.mp3");
    errorSound.play();
    result.innerHTML = "Za mało punktów!";
  }
  setTimeout(() => {
    result.innerHTML = "<br>";
  }, 4000);
}
function koniecGry() 
{
  if (ostatniUpgrade == 2) {
    let poleKońcowe = document.getElementById('poleKońcowe');
    poleKońcowe.innerHTML = "Brawo koniec gry!";
    const win = new Audio("sounds/win.mp3");
    win.play();
    setTimeout(() => {
      location.reload();
    }, 4000);
    setTimeout(() => {
      result.innerHTML = "Reset strony za: 3";
    }, 1000);
    setTimeout(() => {
      result.innerHTML = "Reset strony za: 3, 2";
    }, 2000);
    setTimeout(() => {
      result.innerHTML = "Reset strony za: 3, 2, 1";
    }, 3000);
  } else {
    result.innerHTML = "Nie kupiono ostatniego ulepszenia!";
    const errorSound = new Audio("sounds/error-sound.mp3");
    errorSound.play();
  }
}
function buyUpgradeSpecial(cena, numerUpgrade, tekst) 
{
    if (secialUpgrade == numerUpgrade)
    {
        if (score >= cena) {
            const upgradeSound = new Audio("sounds/upgrade-click-sound.mp3");
            upgradeSound.play();
            clicksPerSecond += numerUpgrade;
            score -= cena;
            let wynik = document.getElementById('wynik');
            wynik.innerHTML = `Clicks: ${score}`;
            let showClicksPerSecond = document.getElementById('showClicksPerSecond');
            showClicksPerSecond.innerHTML = `Generated clicks per second: ${clicksPerSecond}`;
            const upgradeButtonSpecial = document.getElementById(`upgrade_button_special${numerUpgrade}`);
            upgradeButtonSpecial.style.display = "none";
            let uprade_button_space_special = document.getElementById(`upgrade_button_space_special${numerUpgrade}`);
            uprade_button_space_special.innerHTML = tekst ;
            secialUpgrade += 1;
            if(numerUpgrade == 1)
            {
              uruchomAutomatyczneKlikanie()
            }
            if(numerUpgrade == 6)
            {
                ostatniUpgrade += 1;
            }
          } else {
            const errorSound = new Audio("sounds/error-sound.mp3");
            errorSound.play();
            result.innerHTML = "Za mało punktów!";
          }
          setTimeout(() => {
            result.innerHTML = "<br>";
          }, 4000);
    }
    else
    {
        result.innerHTML = "Kup wcześniejsze ulepszenia!";
        const errorSound = new Audio("sounds/error-sound.mp3");
            errorSound.play();
            setTimeout(() => {
            result.innerHTML = "<br>";
            }, 4000);
    }
}
function uruchomAutomatyczneKlikanie() 
{
  if (autoclick !== null) {
    clearInterval(autoclick);
  }
  autoclick = setInterval(function () {
    if (secialUpgrade >= 1) {
      score += clicksPerSecond;
      wynik.innerHTML = `Clicks: ${score}`;
      if (upgradePrędkości1 == 1) {
        let showClicksPerSecond = document.getElementById('showClicksPerSecond');
        showClicksPerSecond.innerHTML = `Generated clicks second: ${clicksPerSecond * 2}`;
      } else {
        let showClicksPerSecond = document.getElementById('showClicksPerSecond');
        showClicksPerSecond.innerHTML = `Generated clicks per second: ${clicksPerSecond}`;
      }
    }
  }, czasMiędzyKliknięciami);
}
function buyGeneratorUpgrade()
{
    if (score >= 10000) {
        const upgradeSound = new Audio("sounds/upgrade-click-sound.mp3");
        upgradeSound.play();
        score -= 10000;
        upgradePrędkości1 += 1;
        czasMiędzyKliknięciami -= 500;
        wynik.innerHTML = `Clicks: ${score}`;
        const generator_button_upgrade1 = document.getElementById("generator_button_upgrade1");
        generator_button_upgrade1.style.display = "none";
        let upgrade_generator_space_1 = document.getElementById('upgrade_generator_space_1');
        upgrade_generator_space_1.innerHTML = "Prędkość generatorów 2x (kupione)";
        uruchomAutomatyczneKlikanie();
    }
    else {
        result.innerHTML = "Za mało punktów!";
        const errorSound = new Audio("sounds/error-sound.mp3");
        errorSound.play();
    }
    setTimeout(() => {
      result.innerHTML = "<br>";
    }, 4000);
} 
function buyUpgradeSuperSpecial(cena, numerUpgrade, tekst, funkcja)
{
    if (score >= cena) 
      {
      const upgradeSound = new Audio("sounds/special-upgrade.mp3");
      upgradeSound.play();  
      funkcja()
      score -= cena;
      wynik.innerHTML = `Clicks: ${score}`;
      const upgrade_button_super_special = document.getElementById(`upgrade_button_super_special${numerUpgrade}`);
      upgrade_button_super_special.style.display = "none";
      let upgrade_button_space_super_special = document.getElementById(`upgrade_button_space_super_special${numerUpgrade}`);
      upgrade_button_space_super_special.innerHTML = tekst;
      } 
    else 
    {
      result.innerHTML = "Za mało punktów!";
      const errorSound = new Audio("sounds/error-sound.mp3");
      errorSound.play();
    }
    setTimeout(() => {
      result.innerHTML = "<br>";
    }, 4000);
}
function test()
{
  console.log("wykonano test i dodano punkty!")
  score += 1000000;
  console.log(combo)
}
function buttonColorChange()
{
  let borderButtonColor = document.getElementById('borderButtonColor').value;
  let backgroundButtonColor = document.getElementById('backgroundButtonColor').value;
  let specialButton = document.getElementById('specialButton');
  let shadowButton = document.getElementById('shadowButton');
  let buttonSpecialHeight = document.getElementById('buttonSpecialHeight').value;
  let buttonSpecialWidth = document.getElementById('buttonSpecialWidth').value;
  let buttonSpecialFont = document.getElementById('buttonSpecialFont').value;
  specialButton.style.fontSize = buttonSpecialFont + "px"
  specialButton.style.height = buttonSpecialHeight + "px"
  specialButton.style.width = buttonSpecialWidth + "px"
  if (shadowButton.checked)
  {
    specialButton.style.boxShadow = "3px 3px 0px 0px rgba(0, 0, 0, 0.5)"
  }
  else
  {
   specialButton.style.boxShadow = "0px 0px 0px 0px rgba(0, 0, 0, 0)"
  }
  if (backgroundButtonColor == "#000000")
  {
    specialButton.style.color = "white"
  }
  else
  {
    specialButton.style.color = "black"
  }

  specialButton.style.borderColor = borderButtonColor
  specialButton.style.backgroundColor = backgroundButtonColor
}
function PageColorChange()
{
  let backgroundPageColor1 = document.getElementById('backgroundPageColor1').value;
  let backgroundPageColor2 = document.getElementById('backgroundPageColor2').value;
  let body = document.getElementById('body');
    body.style.backgroundImage = `linear-gradient(to right, ${backgroundPageColor1}, ${backgroundPageColor2})`
}
function terms()
{
  let container = document.getElementById('container')
  let terms = document.getElementById('terms')
  container.style.display = "none"
  terms.style.display = "block"
}
function termsHide()
{
  let container = document.getElementById('container')
  let terms = document.getElementById('terms')
  terms.style.display = "none"
  container.style.display = "block"
}
function rat()
{
  const ratSong = new Audio("sounds/rat-song.mp3");
  ratSong.play()
  let rat = document.getElementById('rat');
  rat.style.display = "flex";
}
function button_edit()
{
  let button_edit = document.getElementById('button_edit');
  button_edit.style.display = "Block";
}
function background_edit()
{
  let background_edit = document.getElementById('background_edit');
  background_edit.style.display = "Block";
}
function specialButtonClicked()
{
  let special_button_space = document.getElementById("special_button_space");
  // losowanie Math.floor(Math.random() * (m - n + 1)) + n;
  let randomPaddingTop =  Math.floor( Math.random() * 361 );   //od 0 do 360px
  let randomPaddingLeft = Math.floor( Math.random() * 1161 );   //od 0 do 1160px
  //kod z guzika
  let privacy = document.getElementById("privacyPolicy").checked;
  let wynik = document.getElementById("wynik");
  let kliknięciehtml = document.getElementById('kliknięciehtml');
  if (privacy == true) {
    const sound = new Audio("sounds/normal-click-sound.mp3");
    sound.play();
    result.innerHTML = "<br>";
    //zacznij odlicznie kombo
    score = Math.round(score * 10) / 10;
    score += kliknięcie * combo;   //razy combo
    score = Math.round(score * 10) / 10;
    if (combo <= 1)
    {
    combo = 1;
    timerCombo();
    }
    combo += 0.1;
    let combo_wynik = document.getElementById("combo_wynik");
    combo = Math.round(combo * 10) / 10;  
    combo_wynik.innerHTML = `Combo: x${combo}`
    wynik.innerHTML = `Clicks: ${score}`;
    kliknięciehtml.innerHTML = `Clicks per click: ${kliknięcie}`;
    //kod zmiany miejsca guzika
    special_button_space.style.paddingTop = randomPaddingTop+'px'; 
    special_button_space.style.paddingLeft = randomPaddingLeft+'px';
  } else {
    result.innerHTML = "Nie zaakceptowałeś polityki prywatności!";
    setTimeout(() => {
      result.innerHTML = "<br>";
    }, 4000);
    const errorSound = new Audio("sounds/error-sound.mp3");
    errorSound.play();
    }
}
function timerCombo()
{
  if (combo_active !== null) 
  {
    clearInterval(combo_active);
  }
  combo_active = setInterval(function () 
  {
      if(combo > 1)
      {
        if ((combo - 0.2) < 1 )
        {
         
          
          setTimeout(function (){
            let combo_wynik = document.getElementById("combo_wynik");
            combo_wynik.innerHTML = `Combo: x${combo}  sekundy do końca: 1`;
          }, 3000);
          setTimeout(function (){
            let combo_wynik = document.getElementById("combo_wynik");
            combo_wynik.innerHTML = `Combo: x${combo}  sekundy do końca: 2`;
          }, 2000);
          setTimeout(function (){
            let combo_wynik = document.getElementById("combo_wynik");
            combo_wynik.innerHTML = `Combo: x${combo}  sekundy do końca: 3`;
          }, 1000);
           combo = 1;
        }
        else
        {
        combo -= 0.2;
        if (Combo_sekundy !== null) 
        {
        clearInterval(Combo_sekundy);
        }
        let licznikSC = 2;
        Combo_sekundy = setInterval(function ()
        {
        combo = Math.round(combo * 10) / 10;
        let combo_wynik = document.getElementById("combo_wynik");
        combo_wynik.innerHTML = `Combo: x${combo}  sekundy do końca: ${licznikSC}`;
        licznikSC -= 1;
        if (licznikSC == 0)
        {
          clearInterval(Combo_sekundy);
        }
        }, 1000)
        
        }
        combo = Math.round(combo * 10) / 10;
        // console.log("kombo dalej działa");
        // console.log(combo);
      }
      else
      {       
        combo = 1;
        combo_wynik.innerHTML = `Combo: x${combo}`
        clearInterval(combo_active);
        // console.log("koniec kombo");
        // console.log(combo);

      }
  }, 4000);
}
function changeButtonType()
{
  let f = (obecny_display)=> obecny_display == "none" ? "block" : "none";
  let normal_button_space = document.getElementById("normal_button_space");
  let special_button_space = document.getElementById("special_button_space");
  let combo_wynik = document.getElementById("combo_wynik");

  normal_button_space.style.display = f(normal_button_space.style.display);
  special_button_space.style.display = f(special_button_space.style.display);
  combo_wynik.style.display = f(combo_wynik.style.display);
}
function changeButtonTypeBuy()
{
  let button_change = document.getElementById('button_change');
  button_change.style.display = 'block';
}
