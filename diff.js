/* <pre><nowiki> */


/*
 * JavaScript diff algorithm
 * by [[User:Cacycle]] (en.wikipedia.org)
 *
 * An implementation of:
 * Paul Heckel: A technique for isolating differences between files
 * Communications of the ACM 21(4):264 (1978)
 * http://doi.acm.org/10.1145/359460.359467
 *
 * Additional post-pass 5 code for resolving islands caused by adding
 * two common words at the end of sequences of common words
 *
 * Additional detection of block borders and color coding of moved blocks and their original position
 *
 * This code is used by [[User:Cacycle/editor.js]] ([[User:Cacycle/editor]])
 * together with the following stylesheets and the global variable diffStyleMax
 *
 * Usage: var htmlText = diffString(oldText, newText);
 *
 * To install the style sheets you have to run: SetupDiff();
 * (This is already done during the installation of the editor extension SetupEditor())
 *
 */

// css for diff view elements
var styleDiffDelete = styleDiffDelete || 'font-weight: none; text-decoration: none; color: #ffffff; background-color: #990033;';
var styleDiffInsert = styleDiffInsert || 'font-weight: none; text-decoration: none; color: #ffffff; background-color: #009933;';
var styleDiffMoved  = styleDiffMoved  || 'font-weight: bold; vertical-align: text-bottom; font-size: xx-small; padding: 0; border: solid 1px';
var styleDiffColor  = styleDiffColor  || [
  'background-color: #ffff44;',
  'background-color: #b0ff90;',
  'background-color: #ffcc99;',
  'background-color: #99ffff;',
  'background-color: #99ccff;',
  'background-color: #cc99ff;',
  'background-color: #ff99cc;',
  'background-color: #ffd040;',
  'background-color: #d0d0d0;'
];

// html for block move indicators, {block} is replaced by the block number
var htmlMovedRight = htmlMovedRight || '<input type="button" value="&gt;" class="diffMoved{block}">';
var htmlMovedLeft  = htmlMovedLeft  || '<input type="button" value="&lt;" class="diffMoved{block}">';
var htmlBlockStart = htmlBlockStart || '<span class="diffBlock{block}">';
var htmlBlockEnd   = htmlBlockEnd   || '</span>';


// install style sheets

var diffStyleMax;
function SetupDiff() {

  var insert = document.getElementsByTagName('head')[0];
  if (insert != null) {
    var html = '';
    html += '<style type="text/css">\n';
    html += '.diffDelete { ' + styleDiffDelete + ' }\n';
    html += '.diffInsert { ' + styleDiffInsert + ' }\n';
    i = 0;
    while (styleDiffColor[i] != null) {
      html += '.diffBlock' + (i + 1) + ' { ' + styleDiffColor[i] + ' }\n';
      html += '.diffMoved' + (i + 1) + ' { ' + styleDiffColor[i] + ' ' + styleDiffMoved + ' }\n';
      i ++;
    }
    diffStyleMax = i;
    html += '</style>\n';
    insert.innerHTML += html;
  }
  return;
}


function diffString(oldText, newText) {

// text: an object that holds all text related datastructures
// text.newWords: consecutive words of the new text (N)
// text.oldWords: consecutive words of the old text (O)
// text.newToOld: array of corresponding word number in old text (NA)
// text.oldToNew: array of corresponding word number in new text (OA)
  var text = new Object();

// block: an object that holds block move information
// block.newMovedBlock[border number]: block number of a block that has been moved here
// block.newMovedLeft[border number]:  block number of a block that has been moved from here leftwards
// block.newMovedRight[border number]: block number of a block that has been moved from here rightwards
  var block = new Object();

  var outText;

  splitText(oldText, newText, text);
  diff(text);
  detectBlocks(text, block);
  outText = diffHtml(text, block);

  return(outText);
}


// splitText: split new and old text into words
// input: oldText, newText, strings containing the texts
// returns: text.newWords and text.oldWords, arrays containing the texts in arrays of words
// word types have been optimized for Wikipedia source texts

function splitText(oldText, newText, text) {

  text.newWords = new Array();
  text.oldWords = new Array();

// split old text into words
  var result;
  do {

//           /     |    |    |    |    |   |  |     |   |  |  |    |    |    | /
    result = /[\w]+|\[\[|\]\]|\{\{|\}\}|\n+| +|&\w+;|'''|''|=+|\{\||\|\}|\|\-|./g.exec(oldText);
    if (result != null) {
      text.oldWords.push(result[0]);
    }
  } while (result != null);

// split new text into words
  do {
    result = /[\w]+|\[\[|\]\]|\{\{|\}\}|\n+| +|&\w+;|'''|''|=+|\{\||\|\}|\|\-|./g.exec(newText);
    if (result != null) {
      text.newWords.push(result[0]);
    }
  } while (result != null);

  return;
}


// diff: calculate diff information
// input: text.newWords and text.oldWords, arrays containing the texts in arrays of words
// returns: text.newToOld and text.oldToNew, containing the line numbers in the other version

function diff(text) {

// symbol['word']: symbol table for passes 1 - 3, holds words as a hash
// symbol.newCtr:  new word occurences counter (NC)
// symbol.oldCtr:  old word occurences counter (OC)
// symbol.toNew:   table last old word number
// symbol.toOld:   last new word number (OLNA)
  symbol = new Object();
  symbol.newCtr = new Array();
  symbol.oldCtr = new Array();
  symbol.toNew = new Array();
  symbol.toOld = new Array();

  text.newToOld = new Array();
  text.oldToNew = new Array();

// pass 1: parse new text into symbol table s

  var word;
  for (i = 0; i < text.newWords.length; i ++) {
    word = text.newWords[i];

// add new entry to symbol table
    if ( symbol[word] == null) {
      symbol[word] = { newCtr: 0, oldCtr: 0, toNew: null, toOld: null };
    }

// increment symbol table word counter for new text
    symbol[word].newCtr ++;

// add last word number in new text
    symbol[word].toNew = i;
  }

// pass 2: parse old text into symbol table

  for (i = 0; i < text.oldWords.length; i ++) {
    word = text.oldWords[i];

// add new entry to symbol table
    if ( symbol[word] == null) {
      symbol[word] = { newCtr: 0, oldCtr: 0, toNew: null, toOld: null };
    }

// increment symbol table word counter for old text
    symbol[word].oldCtr ++;

// add last word number in old text
    symbol[word].toOld = i;
  }

// pass 3: connect unique words

  for (i in symbol) {

// find words in the symbol table that occur only once in both versions
    if ( (symbol[i].newCtr == 1) && (symbol[i].oldCtr == 1) ) {
      var toNew = symbol[i].toNew;
      var toOld = symbol[i].toOld;

// do not use spaces and non-words as unique markers
      if ( /\w/.test( text.newWords[toNew] ) ) {

// connect from n to o
        text.newToOld[toNew] = toOld;

// connect from o to n
        text.oldToNew[toOld] = toNew;
      }
    }
  }

// pass 4: connect following identical words downwards

  for (i = 0; i < text.newWords.length - 1; i ++) {

// find already connected pairs
    if (text.newToOld[i] != null) {
      j = text.newToOld[i];

// check if the following words are not yet connected
      if ( (text.newToOld[i + 1] == null) && (text.oldToNew[j + 1] == null) ) {

// if the following words are the same connect them
        if ( text.newWords[i + 1] == text.oldWords[j + 1] ) {
          text.newToOld[i + 1] = j + 1;
          text.oldToNew[j + 1] = i + 1;
        }
      }
    }
  }

// pass 5: connect following identical words upwards

  for (i = text.newWords.length - 1; i > 0; i --) {

// find already connected pairs
    if (text.newToOld[i] != null) {
      j = text.newToOld[i];

// check if the preceeding words are not yet connected
      if ( (text.newToOld[i - 1] == null) && (text.oldToNew[j - 1] == null) ) {

// if the preceeding words are the same connect them
        if ( text.newWords[i - 1] == text.oldWords[j - 1] ) {
          text.newToOld[i - 1] = j - 1;
          text.oldToNew[j - 1] = i - 1;
        }
      }
    }
  }

// resolve unresolved regions caused by adding two common words at the
// end of sequences of common words by pairwise comparison

  for (i = 0; i < text.newWords.length - 1; i ++) {

// find already connected pairs
    if (text.newToOld[i] != null) {
      j = text.newToOld[i];

// find corresponding starts of unresolved sequences
      if ( (text.newToOld[i + 1] == null) && (text.oldToNew[j + 1] == null) ) {
        var iStart = i + 1;
        var jStart = j + 1;

// determine the ends of the sequences
        var iEnd = iStart + 1;
        while ( (text.newToOld[iEnd] == null) && (iEnd < text.newWords.length) ) {
          iEnd ++;
        }
        var jEnd = jStart + 1;
        while ( (text.oldToNew[jEnd] == null) && (jEnd < text.oldWords.length) ) {
          jEnd ++;
        }

// compare wordwise, exclude spaces
        for (var iMatch = iStart; iMatch < iEnd; iMatch ++) {
          if ( /\s/.test( text.newWords[iMatch] ) ) {
            continue;
          }
          for (var jMatch = jStart; jMatch < jEnd; jMatch ++) {
            if (text.oldToNew[jMatch] != null) {
              continue;
            }

// check for match
            if ( text.newWords[iMatch] == text.oldWords[jMatch] ) {

// from match extend downwards, do not ignore spaces
              var iDown = iMatch;
              var jDown = jMatch;
              while ( (iDown < iEnd) && (jDown < jEnd) ) {
                if ( text.newWords[iDown] != text.oldWords[jDown] ) {
                  break;
                }
                if ( (text.newToOld[iDown] != null) || (text.oldToNew[jDown] != null) ) {
                  break;
                }
                text.newToOld[iDown] = jDown;
                text.oldToNew[jDown] = iDown;
                iDown ++;
                jDown ++;
              }

// from match extend upwards, do not ignore spaces
              var iUp = iMatch - 1;
              var jUp = jMatch - 1;
              while ( (iUp >= iStart) && (jUp >= jStart) ) {
                if ( text.newWords[iUp] != text.oldWords[jUp] ) {
                  break;
                }
                if ( (text.newToOld[iUp] != null) || (text.oldToNew[jUp] != null) ) {
                  break;
                }
                text.newToOld[iUp] = jUp;
                text.oldToNew[jUp] = iUp;
                iUp --;
                jUp --;
              }
            }
          }
        }
      }
    }
  }
  return;
}


// diffHtml: process diff data into formatted html text
// input: text.newWords and text.oldWords, arrays containing the texts in arrays of words
//        text.newToOld and text.oldToNew, containing the line numbers in the other version
//        block data structure
// returns: outText, a html string

function diffHtml(text, block) {

  var outText = '';

  var i;
  var j;
  var k;

  var blockNumber = 0;
  var identBlockStart = '';
  var identBlockEnd = '';
  var movedBlock;
  var html;

  i = 0;
  j = 0;
  do {

// detect block boundary
    var identText = '';
    if (text.newToOld[i] != j) {
      if ( (text.newToOld[i] != null) && ( (text.oldToNew[j] != null) || (j >= text.oldWords.length) ) ) {
        j = text.newToOld[i];

// block moved right
        movedBlock = block.newMovedRight[blockNumber];
        if (movedBlock > 0) {
          if (movedBlock >= diffStyleMax) {
            movedBlock = diffStyleMax;
          }
          outText += htmlMovedRight.replace(/\{block\}/, movedBlock);
        }

// block moved left
        movedBlock = block.newMovedLeft[blockNumber - 1];
        if (movedBlock > 0) {
          if (movedBlock >= diffStyleMax) {
            movedBlock = diffStyleMax;
          }
          outText += htmlMovedLeft.replace(/\{block\}/, movedBlock);
        }

// check if a block starts here
        movedBlock = block.newMovedBlock[blockNumber];
        if (movedBlock > 0) {
          if (movedBlock >= diffStyleMax) {
            movedBlock = diffStyleMax;
          }
          identBlockStart = htmlBlockStart.replace(/\{block\}/, block.newMovedBlock[blockNumber]);
          identBlockEnd = htmlBlockEnd.replace(/\{block\}/, block.newMovedBlock[blockNumber]);
        }
        else {
          identBlockStart = '';
          identBlockEnd = '';
        }
        blockNumber ++;
      }
    }

// collect consecutive identical text
    while ( (i < text.newWords.length) && (j < text.oldWords.length) ) {
      if ( (text.newToOld[i] == null) || (text.oldToNew[j] == null) ) {
        break;
      }
      if (text.newToOld[i] != j) {
        break;
      }
      identText += text.newWords[i];
      i ++;
      j ++;
    }

// collect consecutive deletions
    var delText = '';
    while ( (text.oldToNew[j] == null) && (j < text.oldWords.length) ) {
      delText += text.oldWords[j];
      j ++;
    }

// collect consecutive inserts
    var insText = '';
    while ( (text.newToOld[i] == null) && (i < text.newWords.length) ) {
      insText += text.newWords[i];
      i ++;
    }

// remove leading and trailing similarities betweein delText and ins from highlighting
    var preText = '';
    var postText = '';
    if ( (delText != '') && (insText != '') ) {

// remove leading similarities
      while ( delText.charAt(0) == insText.charAt(0) ) {
        preText = preText + delText.charAt(0);
        delText = delText.substr(1);
        insText = insText.substr(1);
      }

// remove trailing similarities
      while ( delText.charAt(delText.length - 1) == insText.charAt(insText.length - 1) ) {
        postText = delText.charAt(delText.length - 1) + postText;
        delText = delText.substr(0, delText.length - 1);
        insText = insText.substr(0, insText.length - 1);
      }
    }

// output the identical text, deletions and inserts
    if (identText != '') {
      outText += identBlockStart + escape(identText) + identBlockEnd;
    }
    outText += preText;
    if (delText != '') {
      delText = '<del class="diffDelete">' + escape(delText) + "</del>";
      delText = delText.replace(/\n/g, '&para;<br>');
      outText += delText;
    }
    if (insText != '') {
      insText = '<ins class="diffInsert">' + escape(insText) + "</ins>";
      insText = insText.replace(/\n/g, '&para;<br>');
      outText += insText;
    }
    outText += postText;

  } while (i < text.newWords.length);

// block moved left
  movedBlock = block.newMovedLeft[blockNumber - 1];
  if (movedBlock > 0) {
    if (movedBlock >= diffStyleMax) {
      movedBlock = diffStyleMax;
    }
    outText += htmlMovedLeft.replace(/\{block\}/, movedBlock);
  }

  outText += '\n';

  outText = outText.replace(/  /g, ' &nbsp;');
  outText = outText.replace(/\n/g, '<br>');

  return(outText);
}


// escape: replaces html-sensitive characters in output text with character entities

function escape(text) {

  text = text.replace(/&/g, "&amp;");
  text = text.replace(/</g, "&lt;");
  text = text.replace(/>/g, "&gt;");
  text = text.replace(/"/g, "&quot;"); //"

  return(text);
}


// detectBlocks: detects block borders, detects moved blocks
// input: text object, block object
// returns: block object

function detectBlocks(text, block) {

  block.oldStart  = new Array;
  block.oldToNew  = new Array;
  block.oldLength = new Array;
  block.newStart  = new Array;
  block.newLength = new Array;
  block.newNumber = new Array;
  block.newMovedBlock = new Array;
  block.newMovedLeft  = new Array;
  block.newMovedRight = new Array;
  var i;
  var j;

  var blockNumber = 0;
  var wordCounter = 0;

// get old text block order
  j = 0;
  i = 0;
  do {

// detect block boundaries on old text
    if ( (text.oldToNew[j] != i) ) {
      if ( (text.oldToNew[j] != null) && ( (text.newToOld[i] != null) || (i >= text.newWords.length) ) ) {
        i = text.oldToNew[j];
        if (blockNumber > 0) {
          block.oldLength[blockNumber - 1] = wordCounter;
          wordCounter = 0;
        }
        block.oldStart[blockNumber] = j;
        block.oldToNew[blockNumber] = text.oldToNew[j];
        blockNumber ++;
      }
    }

// jump over identical pairs
    while ( (i < text.newWords.length) && (j < text.oldWords.length) ) {
      if ( (text.newToOld[i] == null) || (text.oldToNew[j] == null) ) {
        break;
      }
      if (text.oldToNew[j] != i) {
        break;
      }
      i ++;
      j ++;
      wordCounter ++;
    }

// jump over consecutive deletions
    while ( (text.oldToNew[j] == null) && (j < text.oldWords.length) ) {
      j ++;
    }

// jump over consecutive inserts
    while ( (text.newToOld[i] == null) && (i < text.newWords.length) ) {
      i ++;
    }
  } while (j < text.oldWords.length);

  block.oldLength[blockNumber - 1] = wordCounter;

// get the block order in the new text
  var lastMin;
  var currMinIndex;
  lastMin = null;

// sort the data by increasing start numbers into new text block info
  for (i = 0; i < blockNumber; i ++) {
    currMin = null;
    for (j = 0; j < blockNumber; j ++) {
      curr = block.oldToNew[j];
      if ( (curr > lastMin) || (lastMin == null) ) {
        if ( (curr < currMin) || (currMin == null) ) {
          currMin = curr;
          currMinIndex = j;
        }
      }
    }
    block.newStart[i] = block.oldToNew[currMinIndex];
    block.newLength[i] = block.oldLength[currMinIndex];
    block.newNumber[i] = currMinIndex;
    lastMin = currMin;
  }

// detect not moved blocks
  for (i = 0; i < blockNumber; i ++) {
    if (block.newMovedBlock[i] == null) {
      if (block.newNumber[i] == i) {
        block.newMovedBlock[i] = 0;
      }
    }
  }

// detect switches of neighbouring blocks
  for (i = 0; i < blockNumber - 1; i ++) {
    if ( (block.newMovedBlock[i] == null) && (block.newMovedBlock[i + 1] == null) ) {
      if (block.newNumber[i] - block.newNumber[i + 1] == 1) {
        if ( (block.newNumber[i + 1] - block.newNumber[i + 2] != 1) || (i + 2 >= blockNumber) )  {

// the shorter one is declared the moved one
          if (block.newLength[i] < block.newLength[i + 1]) {
            block.newMovedBlock[i] = 1;
            block.newMovedBlock[i + 1] = 0;
          }
          else {
            block.newMovedBlock[i] = 0;
            block.newMovedBlock[i + 1] = 1;
          }
        }
      }
    }
  }

// mark all others as moved and number the moved blocks
  j = 1;
  for (i = 0; i < blockNumber; i ++) {
    if ( (block.newMovedBlock[i] == null) || (block.newMovedBlock[i] == 1) ) {
      block.newMovedBlock[i] = j++;
    }
  }

// check if a block has been moved from this block border
  for (i = 0; i < blockNumber; i ++) {
    for (j = 0; j < blockNumber; j ++) {

      if (block.newNumber[j] == i) {
        if (block.newMovedBlock[j] > 0) {

// block moved right
          if (block.newNumber[j] < j) {
            block.newMovedRight[i] = block.newMovedBlock[j];
          }

// block moved left
          else {
            block.newMovedLeft[i] = block.newMovedBlock[j];
          }
        }
      }
    }
  }

  return;
}


/* </nowiki></pre> */