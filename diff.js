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
 */

// <style type="text/css">\n';
//   .previewBox { 'background-color: #f0f0f0;' }
//   .diffDelete { 'font-weight: none; text-decoration: none; color: #ffffff; background-color: #990033;' }
//   .diffInsert { 'font-weight: none; text-decoration: none; color: #ffffff; background-color: #009933;' }
//   .diffBlock0 { 'background-color: #f0f0f0;' }
//   .diffBlock1 { 'background-color: #cccccc;' }
// </style>\n';


function diffString(oldText, newText) {

// text: an object that holds all text datastructures
// text.newWords: consecutive words of the new text (N)
// text.oldWords: consecutive words of the old text (O)
// text.newToOld: array of corresponding word number in old text (NA)
// text.oldToNew: array of corresponding word number in new text (OA)
  var text = new Object();
  var outText;

  splitText(oldText, newText, text);
  diff(text);
  outText = diffHtml(text);

  return(outText);
}


// splitText: split new and old text into words
// input: oldText, newText, strings containing the texts
// returns: text.newWords and text.oldWords, arrays containing the texts in arrays of words
// word types have been optimized for Wikipedia source texts

function splitText(oldText, newText, text) {

// text.newWords: consecutive words of the new text (N)
// text.oldWords: consecutive words of the old text (O)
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

// text.newToOld: array of corresponding word number in old text (NA)
// text.oldToNew: array of corresponding word number in new text (OA)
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

//  text = pass4(text);
//  function pass4(text) {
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
// returns: outText, a html string

function diffHtml(text) {

  var outText;

  var block = 1;
  outText = '<span class="diffBlock0">';

  var i = 0;
  var j = 0;
  do {

// detect block boundary
    var identText = '';
    if (text.newToOld[i] != j) {
      if (text.newToOld[i] != null) {
        j = text.newToOld[i];
        identText += '</span><span class="diffBlock' + block + '">';
        block = 1 - block;
      }
    }

// collect consecutive identical text
    while ( (i < text.newWords.length) && (j < text.oldWords.length) ) {
      if ( (text.newToOld[i] == null) || (text.oldToNew[j] == null) ) {
        break;
      }
      identText += escape(text.newWords[i]);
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
    outText += identText;
    outText += preText;
    if (delText != '') {
      delText = '<font class="diffDelete">' + escape(delText) + "</font>";
      delText = delText.replace(/\n/g, '&para;<br>');
      outText += delText;
    }
    if (insText != '') {
      insText = '<font class="diffInsert">' + escape(insText) + "</font>";
      insText = insText.replace(/\n/g, '&para;<br>');
      outText += insText;
    }
    outText += postText;

  } while (i < text.newWords.length);

  outText += '</span>';
  outText = outText.replace(/  /g, ' &nbsp;');
  outText = outText.replace(/$/g, '\n');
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


/* </nowiki></pre> */