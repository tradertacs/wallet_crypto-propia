

//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(col * cellSize, row * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));

const P = 2n ** 256n - 2n ** 32n - 977n;
const N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141n;
const G = [0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798n,
           0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8n];

const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const fromHex = h => Uint8Array.from(h.match(/../g) || [], x => parseInt(x, 16));
const big2bytes = (n, len = 32) => fromHex(n.toString(16).padStart(len * 2, '0'));
const mod = (a, m = P) => { const r = a % m; return r >= 0n ? r : r + m; };
function inv(a, m = P) {
  let lm = 1n, hm = 0n, low = mod(a, m), high = m;
  while (low > 1n) { const r = high / low; [lm, low, hm, high] = [hm - lm * r, high - low * r, lm, low]; }
  return mod(lm, m);
}
function padd(p, q) {
  if (!p) return q; if (!q) return p;
  let l;
  if (p[0] === q[0]) {
    if (mod(p[1] + q[1]) === 0n) return null;
    l = mod(3n * p[0] * p[0] * inv(2n * p[1]));
  } else l = mod((q[1] - p[1]) * inv(q[0] - p[0]));
  const x = mod(l * l - p[0] - q[0]);
  return [x, mod(l * (p[0] - x) - p[1])];
}
function pmul(k) { let r = null, a = G; while (k > 0n) { if (k & 1n) r = padd(r, a); a = padd(a, a); k >>= 1n; } return r; }

const M64 = (1n << 64n) - 1n;
const RC = ['1','8082','800000000000808a','8000000080008000','808b','80000001','8000000080008081','8000000000008009','8a','88','80008009','8000000a','8000808b','800000000000008b','8000000000008089','8000000000008003','8000000000008002','8000000000000080','800a','800000008000000a','8000000080008081','8000000000008080','80000001','8000000080008008'].map(h => BigInt('0x' + h));
const ROT = [[0,36,3,41,18],[1,44,10,45,2],[62,6,43,15,61],[28,55,25,21,56],[27,20,39,8,14]];
const rotl = (v, n) => n === 0 ? v : ((v << BigInt(n)) | (v >> BigInt(64 - n))) & M64;
function keccakF(A) {
  for (let r = 0; r < 24; r++) {
    const C = [0,1,2,3,4].map(x => A[x] ^ A[x+5] ^ A[x+10] ^ A[x+15] ^ A[x+20]);
    for (let x = 0; x < 5; x++) { const D = C[(x+4)%5] ^ rotl(C[(x+1)%5], 1); for (let y = 0; y < 5; y++) A[x+5*y] ^= D; }
    const B = new Array(25);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[y + 5*((2*x + 3*y) % 5)] = rotl(A[x+5*y], ROT[x][y]);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) A[x+5*y] = B[x+5*y] ^ ((~B[(x+1)%5+5*y]) & M64 & B[(x+2)%5+5*y]);
    A[0] ^= RC[r];
  }
}
function keccak256(msg) {
  const rate = 136, pad = rate - (msg.length % rate);
  const p = new Uint8Array(msg.length + pad); p.set(msg); p[msg.length] ^= 0x01; p[p.length - 1] ^= 0x80;
  const A = new Array(25).fill(0n);
  for (let off = 0; off < p.length; off += rate) {
    for (let i = 0; i < rate / 8; i++) { let v = 0n; for (let b = 7; b >= 0; b--) v = (v << 8n) | BigInt(p[off + i*8 + b]); A[i] ^= v; }
    keccakF(A);
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 4; i++) { let v = A[i]; for (let b = 0; b < 8; b++) { out[i*8 + b] = Number(v & 0xffn); v >>= 8n; } }
  return out;
}
function checksum(addrHex) {
  const h = hex(keccak256(new TextEncoder().encode(addrHex)));
  return '0x' + [...addrHex].map((c, i) => parseInt(h[i], 16) >= 8 ? c.toUpperCase() : c).join('');
}
function fromPrivate(privBytes) {
  const k = BigInt('0x' + hex(privBytes));
  if (k <= 0n || k >= N) throw new Error('Clave privada fuera de rango');
  return { address: evmFromPriv(privBytes) };
}

async function keystore(privBytes, address, password, subtle, rand, iterations = 262144) {
  const salt = rand(32), iv = rand(16), idb = rand(16);
  const base = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const dk = new Uint8Array(await subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, 256));
  const aes = await subtle.importKey('raw', dk.slice(0, 16), { name: 'AES-CTR' }, false, ['encrypt']);
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-CTR', counter: iv, length: 128 }, aes, privBytes));
  const macIn = new Uint8Array(16 + ct.length); macIn.set(dk.slice(16, 32)); macIn.set(ct, 16);
  idb[6] = (idb[6] & 0x0f) | 0x40; idb[8] = (idb[8] & 0x3f) | 0x80;
  const u = hex(idb);
  return {
    version: 3,
    id: `${u.slice(0,8)}-${u.slice(8,12)}-${u.slice(12,16)}-${u.slice(16,20)}-${u.slice(20)}`,
    address: address.slice(2).toLowerCase(),
    crypto: {
      ciphertext: hex(ct), cipherparams: { iv: hex(iv) }, cipher: 'aes-128-ctr',
      kdf: 'pbkdf2', kdfparams: { c: iterations, dklen: 32, prf: 'hmac-sha256', salt: hex(salt) },
      mac: hex(keccak256(macIn))
    }
  };
}

// ================= Primitivas ampliadas: SHA-512, HMAC, RIPEMD-160, bech32, BIP39/32, SLIP-10, Ed25519, Monero =================
const utf8 = s => new TextEncoder().encode(s);
const cat = (...a) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
const b2n = b => BigInt('0x' + (hex(b) || '0'));
const le2n = b => b2n(Uint8Array.from(b).reverse());
const n2le = (n, len = 32) => big2bytes(n, len).reverse();
const zero = b => { if (b && b.fill) b.fill(0); };

// --- SHA-512 (constantes calculadas con raíces enteras: no hay tabla escrita a mano) ---
function iroot(n, k) {
  const K = BigInt(k); let x = 1n << BigInt(Math.ceil(n.toString(2).length / k) + 1);
  for (;;) { const y = ((K - 1n) * x + n / x ** (K - 1n)) / K; if (y >= x) return x; x = y; }
}
const PRIMES = []; for (let p = 2; PRIMES.length < 80; p++) { let ok = true; for (const q of PRIMES) { if (q * q > p) break; if (p % q === 0) { ok = false; break; } } if (ok) PRIMES.push(p); }
const K512 = PRIMES.map(p => iroot(BigInt(p) << 192n, 3) & M64);
const H512 = PRIMES.slice(0, 8).map(p => iroot(BigInt(p) << 128n, 2) & M64);
const rotr64 = (x, n) => ((x >> BigInt(n)) | (x << BigInt(64 - n))) & M64;
function sha512(m) {
  const l = m.length, nb = ((l + 17 + 127) >> 7) << 7, p = new Uint8Array(nb); p.set(m); p[l] = 0x80;
  const bits = BigInt(l) * 8n; for (let i = 0; i < 16; i++) p[nb - 1 - i] = Number((bits >> BigInt(8 * i)) & 0xffn);
  const H = H512.slice(), W = new Array(80);
  for (let o = 0; o < nb; o += 128) {
    for (let i = 0; i < 16; i++) { let v = 0n; for (let b = 0; b < 8; b++) v = (v << 8n) | BigInt(p[o + i * 8 + b]); W[i] = v; }
    for (let i = 16; i < 80; i++) {
      const a = W[i - 15], b = W[i - 2];
      const s0 = rotr64(a, 1) ^ rotr64(a, 8) ^ (a >> 7n), s1 = rotr64(b, 19) ^ rotr64(b, 61) ^ (b >> 6n);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) & M64;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 80; i++) {
      const t1 = (h + (rotr64(e, 14) ^ rotr64(e, 18) ^ rotr64(e, 41)) + ((e & f) ^ (~e & M64 & g)) + K512[i] + W[i]) & M64;
      const t2 = ((rotr64(a, 28) ^ rotr64(a, 34) ^ rotr64(a, 39)) + ((a & b) ^ (a & c) ^ (b & c))) & M64;
      h = g; g = f; f = e; e = (d + t1) & M64; d = c; c = b; b = a; a = (t1 + t2) & M64;
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => H[i] = (H[i] + v) & M64);
  }
  const out = new Uint8Array(64); H.forEach((v, i) => out.set(big2bytes(v, 8), i * 8)); return out;
}
function hmac512(key, msg) {
  if (key.length > 128) key = sha512(key);
  const k = new Uint8Array(128); k.set(key);
  const ip = k.map(x => x ^ 0x36), op = k.map(x => x ^ 0x5c);
  return sha512(cat(op, sha512(cat(ip, msg))));
}

// --- RIPEMD-160 + HASH160 ---
const RMD = {
  r1: [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15, 7,4,13,1,10,6,15,3,12,0,9,5,2,14,11,8, 3,10,14,4,9,15,8,1,2,7,0,6,13,11,5,12, 1,9,11,10,0,8,12,4,13,3,7,15,14,5,6,2, 4,0,5,9,7,12,2,10,14,1,3,8,11,6,15,13],
  r2: [5,14,7,0,9,2,11,4,13,6,15,8,1,10,3,12, 6,11,3,7,0,13,5,10,14,15,8,12,4,9,1,2, 15,5,1,3,7,14,6,9,11,8,12,2,10,0,4,13, 8,6,4,1,3,11,15,0,5,12,2,13,9,7,10,14, 12,15,10,4,1,5,8,7,6,2,13,14,0,3,9,11],
  s1: [11,14,15,12,5,8,7,9,11,13,14,15,6,7,9,8, 7,6,8,13,11,9,7,15,7,12,15,9,11,7,13,12, 11,13,6,7,14,9,13,15,14,8,13,6,5,12,7,5, 11,12,14,15,14,15,9,8,9,14,5,6,8,6,5,12, 9,15,5,11,6,8,13,12,5,12,13,14,11,8,5,6],
  s2: [8,9,9,11,13,15,15,5,7,7,8,11,14,14,12,6, 9,13,15,7,12,8,9,11,7,7,12,7,6,15,13,11, 9,7,15,11,8,6,6,14,12,13,5,14,13,13,7,5, 15,5,8,11,14,14,6,14,6,9,12,9,12,5,15,8, 8,5,12,9,12,5,14,6,8,13,6,5,15,13,11,11],
  k1: [0x00000000, 0x5A827999, 0x6ED9EBA1, 0x8F1BBCDC, 0xA953FD4E], k2: [0x50A28BE6, 0x5C4DD124, 0x6D703EF3, 0x7A6D76E9, 0x00000000]
};
const rol32 = (x, n) => (x << n) | (x >>> (32 - n));
function rmdF(j, x, y, z) {
  switch (j >> 4) { case 0: return x ^ y ^ z; case 1: return (x & y) | (~x & z); case 2: return (x | ~y) ^ z; case 3: return (x & z) | (y & ~z); default: return x ^ (y | ~z); }
}
function ripemd160(m) {
  const l = m.length, nb = ((l + 9 + 63) >> 6) << 6, p = new Uint8Array(nb); p.set(m); p[l] = 0x80;
  const dv = new DataView(p.buffer); dv.setUint32(nb - 8, (l * 8) >>> 0, true); dv.setUint32(nb - 4, Math.floor(l * 8 / 4294967296), true);
  let h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE, h3 = 0x10325476, h4 = 0xC3D2E1F0; const X = new Uint32Array(16);
  for (let o = 0; o < nb; o += 64) {
    for (let i = 0; i < 16; i++) X[i] = dv.getUint32(o + i * 4, true);
    let a = h0, b = h1, c = h2, d = h3, e = h4, a2 = h0, b2 = h1, c2 = h2, d2 = h3, e2 = h4;
    for (let j = 0; j < 80; j++) {
      let t = (rol32((a + rmdF(j, b, c, d) + X[RMD.r1[j]] + RMD.k1[j >> 4]) | 0, RMD.s1[j]) + e) | 0;
      a = e; e = d; d = rol32(c, 10); c = b; b = t;
      t = (rol32((a2 + rmdF(79 - j, b2, c2, d2) + X[RMD.r2[j]] + RMD.k2[j >> 4]) | 0, RMD.s2[j]) + e2) | 0;
      a2 = e2; e2 = d2; d2 = rol32(c2, 10); c2 = b2; b2 = t;
    }
    const t = (h1 + c + d2) | 0; h1 = (h2 + d + e2) | 0; h2 = (h3 + e + a2) | 0; h3 = (h4 + a + b2) | 0; h4 = (h0 + b + c2) | 0; h0 = t;
  }
  const out = new Uint8Array(20), ov = new DataView(out.buffer); [h0, h1, h2, h3, h4].forEach((v, i) => ov.setUint32(i * 4, v >>> 0, true)); return out;
}
const hash160 = b => ripemd160(sha256(b));
function b58check(payload) { const full = cat(payload, sha256(sha256(payload)).slice(0, 4)); return b58(full); }

// --- bech32 (BIP-173, solo v0 / P2WPKH) ---
const BECH = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
function bech32Polymod(v) {
  const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]; let chk = 1;
  for (const x of v) { const b = chk >>> 25; chk = ((chk & 0x1ffffff) << 5) ^ x; for (let i = 0; i < 5; i++) if ((b >>> i) & 1) chk ^= G[i]; }
  return chk >>> 0;
}
function bech32Encode(hrp, ver, prog) {
  let acc = 0, bits = 0; const data = [ver];
  for (const b of prog) { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; data.push((acc >> bits) & 31); } acc &= (1 << bits) - 1; }
  if (bits) data.push((acc << (5 - bits)) & 31);
  const hx = [...hrp].map(c => c.charCodeAt(0) >> 5).concat([0], [...hrp].map(c => c.charCodeAt(0) & 31));
  const pm = bech32Polymod(hx.concat(data, [0, 0, 0, 0, 0, 0])) ^ 1;
  const chk = []; for (let i = 0; i < 6; i++) chk.push((pm >>> (5 * (5 - i))) & 31);
  return hrp + '1' + data.concat(chk).map(x => BECH[x]).join('');
}

// --- Direcciones secp256k1: Bitcoin (SegWit nativo), Zcash (transparente), WIF ---
function pubCompressed(priv) { const Q = pmul(b2n(priv)); return cat(new Uint8Array([2 + Number(Q[1] & 1n)]), big2bytes(Q[0])); }
const btcAddress = priv => bech32Encode('bc', 0, hash160(pubCompressed(priv)));
const zecAddress = priv => b58check(cat(new Uint8Array([0x1c, 0xb8]), hash160(pubCompressed(priv))));
const wif = priv => b58check(cat(new Uint8Array([0x80]), priv, new Uint8Array([1])));
const ltcAddress = priv => bech32Encode('ltc', 0, hash160(pubCompressed(priv)));
const ltcWif = priv => b58check(cat(new Uint8Array([0xB0]), priv, new Uint8Array([1])));
// XRP: dirección clásica «r…» (alfabeto Base58 de Ripple) = 0x00 + hash160(clave pública comprimida) + suma de control
const RIPPLE58 = 'rpshnaf39wBUDNEGHJKLM4PQRST7VWXYZ2bcdeCg65jkm8oFqi1tuvAxyz';
function b58x(bytes, A) { let n = BigInt('0x' + hex(bytes)), s = ''; while (n > 0n) { s = A[Number(n % 58n)] + s; n /= 58n; } for (const b of bytes) { if (b === 0) s = A[0] + s; else break; } return s; }
const xrpAddress = priv => { const p = cat(new Uint8Array([0]), hash160(pubCompressed(priv))); return b58x(cat(p, sha256(sha256(p)).slice(0, 4)), RIPPLE58); };
// Stellar: StrKey = base32(versión + clave + CRC16-XModem little-endian)
function b32(bytes) { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let acc = 0, bits = 0, o = ''; for (const b of bytes) { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; o += A[(acc >> bits) & 31]; } acc &= (1 << bits) - 1; } if (bits) o += A[(acc << (5 - bits)) & 31]; return o; }
function strkey(ver, data) { const p = cat(new Uint8Array([ver]), data), c = crc16x(p); return b32(cat(p, new Uint8Array([c & 255, c >> 8]))); }
const xlmAddress = pub => strkey(6 << 3, pub), xlmSecret = seed => strkey(18 << 3, seed);

// --- BIP-39 ---
const BIP39W = 'abandon ability able about above absent absorb abstract absurd abuse access accident account accuse achieve acid acoustic acquire across act action actor actress actual adapt add addict address adjust admit adult advance advice aerobic affair afford afraid again age agent agree ahead aim air airport aisle alarm album alcohol alert alien all alley allow almost alone alpha already also alter always amateur amazing among amount amused analyst anchor ancient anger angle angry animal ankle announce annual another answer antenna antique anxiety any apart apology appear apple approve april arch arctic area arena argue arm armed armor army around arrange arrest arrive arrow art artefact artist artwork ask aspect assault asset assist assume asthma athlete atom attack attend attitude attract auction audit august aunt author auto autumn average avocado avoid awake aware away awesome awful awkward axis baby bachelor bacon badge bag balance balcony ball bamboo banana banner bar barely bargain barrel base basic basket battle beach bean beauty because become beef before begin behave behind believe below belt bench benefit best betray better between beyond bicycle bid bike bind biology bird birth bitter black blade blame blanket blast bleak bless blind blood blossom blouse blue blur blush board boat body boil bomb bone bonus book boost border boring borrow boss bottom bounce box boy bracket brain brand brass brave bread breeze brick bridge brief bright bring brisk broccoli broken bronze broom brother brown brush bubble buddy budget buffalo build bulb bulk bullet bundle bunker burden burger burst bus business busy butter buyer buzz cabbage cabin cable cactus cage cake call calm camera camp can canal cancel candy cannon canoe canvas canyon capable capital captain car carbon card cargo carpet carry cart case cash casino castle casual cat catalog catch category cattle caught cause caution cave ceiling celery cement census century cereal certain chair chalk champion change chaos chapter charge chase chat cheap check cheese chef cherry chest chicken chief child chimney choice choose chronic chuckle chunk churn cigar cinnamon circle citizen city civil claim clap clarify claw clay clean clerk clever click client cliff climb clinic clip clock clog close cloth cloud clown club clump cluster clutch coach coast coconut code coffee coil coin collect color column combine come comfort comic common company concert conduct confirm congress connect consider control convince cook cool copper copy coral core corn correct cost cotton couch country couple course cousin cover coyote crack cradle craft cram crane crash crater crawl crazy cream credit creek crew cricket crime crisp critic crop cross crouch crowd crucial cruel cruise crumble crunch crush cry crystal cube culture cup cupboard curious current curtain curve cushion custom cute cycle dad damage damp dance danger daring dash daughter dawn day deal debate debris decade december decide decline decorate decrease deer defense define defy degree delay deliver demand demise denial dentist deny depart depend deposit depth deputy derive describe desert design desk despair destroy detail detect develop device devote diagram dial diamond diary dice diesel diet differ digital dignity dilemma dinner dinosaur direct dirt disagree discover disease dish dismiss disorder display distance divert divide divorce dizzy doctor document dog doll dolphin domain donate donkey donor door dose double dove draft dragon drama drastic draw dream dress drift drill drink drip drive drop drum dry duck dumb dune during dust dutch duty dwarf dynamic eager eagle early earn earth easily east easy echo ecology economy edge edit educate effort egg eight either elbow elder electric elegant element elephant elevator elite else embark embody embrace emerge emotion employ empower empty enable enact end endless endorse enemy energy enforce engage engine enhance enjoy enlist enough enrich enroll ensure enter entire entry envelope episode equal equip era erase erode erosion error erupt escape essay essence estate eternal ethics evidence evil evoke evolve exact example excess exchange excite exclude excuse execute exercise exhaust exhibit exile exist exit exotic expand expect expire explain expose express extend extra eye eyebrow fabric face faculty fade faint faith fall false fame family famous fan fancy fantasy farm fashion fat fatal father fatigue fault favorite feature february federal fee feed feel female fence festival fetch fever few fiber fiction field figure file film filter final find fine finger finish fire firm first fiscal fish fit fitness fix flag flame flash flat flavor flee flight flip float flock floor flower fluid flush fly foam focus fog foil fold follow food foot force forest forget fork fortune forum forward fossil foster found fox fragile frame frequent fresh friend fringe frog front frost frown frozen fruit fuel fun funny furnace fury future gadget gain galaxy gallery game gap garage garbage garden garlic garment gas gasp gate gather gauge gaze general genius genre gentle genuine gesture ghost giant gift giggle ginger giraffe girl give glad glance glare glass glide glimpse globe gloom glory glove glow glue goat goddess gold good goose gorilla gospel gossip govern gown grab grace grain grant grape grass gravity great green grid grief grit grocery group grow grunt guard guess guide guilt guitar gun gym habit hair half hammer hamster hand happy harbor hard harsh harvest hat have hawk hazard head health heart heavy hedgehog height hello helmet help hen hero hidden high hill hint hip hire history hobby hockey hold hole holiday hollow home honey hood hope horn horror horse hospital host hotel hour hover hub huge human humble humor hundred hungry hunt hurdle hurry hurt husband hybrid ice icon idea identify idle ignore ill illegal illness image imitate immense immune impact impose improve impulse inch include income increase index indicate indoor industry infant inflict inform inhale inherit initial inject injury inmate inner innocent input inquiry insane insect inside inspire install intact interest into invest invite involve iron island isolate issue item ivory jacket jaguar jar jazz jealous jeans jelly jewel job join joke journey joy judge juice jump jungle junior junk just kangaroo keen keep ketchup key kick kid kidney kind kingdom kiss kit kitchen kite kitten kiwi knee knife knock know lab label labor ladder lady lake lamp language laptop large later latin laugh laundry lava law lawn lawsuit layer lazy leader leaf learn leave lecture left leg legal legend leisure lemon lend length lens leopard lesson letter level liar liberty library license life lift light like limb limit link lion liquid list little live lizard load loan lobster local lock logic lonely long loop lottery loud lounge love loyal lucky luggage lumber lunar lunch luxury lyrics machine mad magic magnet maid mail main major make mammal man manage mandate mango mansion manual maple marble march margin marine market marriage mask mass master match material math matrix matter maximum maze meadow mean measure meat mechanic medal media melody melt member memory mention menu mercy merge merit merry mesh message metal method middle midnight milk million mimic mind minimum minor minute miracle mirror misery miss mistake mix mixed mixture mobile model modify mom moment monitor monkey monster month moon moral more morning mosquito mother motion motor mountain mouse move movie much muffin mule multiply muscle museum mushroom music must mutual myself mystery myth naive name napkin narrow nasty nation nature near neck need negative neglect neither nephew nerve nest net network neutral never news next nice night noble noise nominee noodle normal north nose notable note nothing notice novel now nuclear number nurse nut oak obey object oblige obscure observe obtain obvious occur ocean october odor off offer office often oil okay old olive olympic omit once one onion online only open opera opinion oppose option orange orbit orchard order ordinary organ orient original orphan ostrich other outdoor outer output outside oval oven over own owner oxygen oyster ozone pact paddle page pair palace palm panda panel panic panther paper parade parent park parrot party pass patch path patient patrol pattern pause pave payment peace peanut pear peasant pelican pen penalty pencil people pepper perfect permit person pet phone photo phrase physical piano picnic picture piece pig pigeon pill pilot pink pioneer pipe pistol pitch pizza place planet plastic plate play please pledge pluck plug plunge poem poet point polar pole police pond pony pool popular portion position possible post potato pottery poverty powder power practice praise predict prefer prepare present pretty prevent price pride primary print priority prison private prize problem process produce profit program project promote proof property prosper protect proud provide public pudding pull pulp pulse pumpkin punch pupil puppy purchase purity purpose purse push put puzzle pyramid quality quantum quarter question quick quit quiz quote rabbit raccoon race rack radar radio rail rain raise rally ramp ranch random range rapid rare rate rather raven raw razor ready real reason rebel rebuild recall receive recipe record recycle reduce reflect reform refuse region regret regular reject relax release relief rely remain remember remind remove render renew rent reopen repair repeat replace report require rescue resemble resist resource response result retire retreat return reunion reveal review reward rhythm rib ribbon rice rich ride ridge rifle right rigid ring riot ripple risk ritual rival river road roast robot robust rocket romance roof rookie room rose rotate rough round route royal rubber rude rug rule run runway rural sad saddle sadness safe sail salad salmon salon salt salute same sample sand satisfy satoshi sauce sausage save say scale scan scare scatter scene scheme school science scissors scorpion scout scrap screen script scrub sea search season seat second secret section security seed seek segment select sell seminar senior sense sentence series service session settle setup seven shadow shaft shallow share shed shell sheriff shield shift shine ship shiver shock shoe shoot shop short shoulder shove shrimp shrug shuffle shy sibling sick side siege sight sign silent silk silly silver similar simple since sing siren sister situate six size skate sketch ski skill skin skirt skull slab slam sleep slender slice slide slight slim slogan slot slow slush small smart smile smoke smooth snack snake snap sniff snow soap soccer social sock soda soft solar soldier solid solution solve someone song soon sorry sort soul sound soup source south space spare spatial spawn speak special speed spell spend sphere spice spider spike spin spirit split spoil sponsor spoon sport spot spray spread spring spy square squeeze squirrel stable stadium staff stage stairs stamp stand start state stay steak steel stem step stereo stick still sting stock stomach stone stool story stove strategy street strike strong struggle student stuff stumble style subject submit subway success such sudden suffer sugar suggest suit summer sun sunny sunset super supply supreme sure surface surge surprise surround survey suspect sustain swallow swamp swap swarm swear sweet swift swim swing switch sword symbol symptom syrup system table tackle tag tail talent talk tank tape target task taste tattoo taxi teach team tell ten tenant tennis tent term test text thank that theme then theory there they thing this thought three thrive throw thumb thunder ticket tide tiger tilt timber time tiny tip tired tissue title toast tobacco today toddler toe together toilet token tomato tomorrow tone tongue tonight tool tooth top topic topple torch tornado tortoise toss total tourist toward tower town toy track trade traffic tragic train transfer trap trash travel tray treat tree trend trial tribe trick trigger trim trip trophy trouble truck true truly trumpet trust truth try tube tuition tumble tuna tunnel turkey turn turtle twelve twenty twice twin twist two type typical ugly umbrella unable unaware uncle uncover under undo unfair unfold unhappy uniform unique unit universe unknown unlock until unusual unveil update upgrade uphold upon upper upset urban urge usage use used useful useless usual utility vacant vacuum vague valid valley valve van vanish vapor various vast vault vehicle velvet vendor venture venue verb verify version very vessel veteran viable vibrant vicious victory video view village vintage violin virtual virus visa visit visual vital vivid vocal voice void volcano volume vote voyage wage wagon wait walk wall walnut want warfare warm warrior wash wasp waste water wave way wealth weapon wear weasel weather web wedding weekend weird welcome west wet whale what wheat wheel when where whip whisper wide width wife wild will win window wine wing wink winner winter wire wisdom wise wish witness wolf woman wonder wood wool word work world worry worth wrap wreck wrestle wrist write wrong yard year yellow you young youth zebra zero zone zoo'.split(' ');
function entropyToMnemonic(ent) {
  if (![16, 20, 24, 28, 32].includes(ent.length)) throw new Error('Entropía inválida');
  const cs = ent.length * 8 / 32, h = sha256(ent);
  let bits = ''; for (const b of ent) bits += b.toString(2).padStart(8, '0');
  bits += h[0].toString(2).padStart(8, '0').slice(0, cs);
  const w = []; for (let i = 0; i < bits.length; i += 11) w.push(BIP39W[parseInt(bits.slice(i, i + 11), 2)]);
  return w.join(' ');
}
function mnemonicToEntropy(str) {
  const w = str.normalize('NFKD').trim().toLowerCase().split(/\s+/);
  if (![12, 15, 18, 21, 24].includes(w.length)) throw new Error('La frase debe tener 12, 15, 18, 21 o 24 palabras.');
  let bits = '';
  for (const x of w) { const i = BIP39W.indexOf(x); if (i < 0) throw new Error(`Palabra no válida: “${x}”`); bits += i.toString(2).padStart(11, '0'); }
  const cs = w.length * 11 / 33, eb = bits.length - cs, ent = new Uint8Array(eb / 8);
  for (let i = 0; i < ent.length; i++) ent[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  if (sha256(ent)[0].toString(2).padStart(8, '0').slice(0, cs) !== bits.slice(eb)) throw new Error('La frase tiene un error: el control de verificación no coincide.');
  return ent;
}
async function mnemonicToSeed(m, subtle = crypto.subtle, pass = '') {
  const k = await subtle.importKey('raw', utf8(m.normalize('NFKD')), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({ name: 'PBKDF2', salt: utf8('mnemonic' + String(pass).normalize('NFKD')), iterations: 2048, hash: 'SHA-512' }, k, 512));
}

// --- BIP-32 (secp256k1) y SLIP-10 (Ed25519) ---
const ser32 = i => new Uint8Array([i >>> 24 & 255, i >>> 16 & 255, i >>> 8 & 255, i & 255]);
function bip32Path(seed, path) {
  const I = hmac512(utf8('Bitcoin seed'), seed); let k = I.slice(0, 32), c = I.slice(32);
  for (const s of path.split('/').slice(1)) {
    const i = (parseInt(s) + (s.endsWith("'") ? 0x80000000 : 0)) >>> 0;
    const data = i >= 0x80000000 ? cat(new Uint8Array([0]), k, ser32(i)) : cat(pubCompressed(k), ser32(i));
    const J = hmac512(c, data), il = b2n(J.slice(0, 32)), kn = (il + b2n(k)) % N;
    if (il >= N || kn === 0n) throw new Error('Derivación inválida, probá otra cuenta');
    k = big2bytes(kn); c = J.slice(32);
  }
  return k;
}
function slip10Ed(seed, path) {
  const I = hmac512(utf8('ed25519 seed'), seed); let k = I.slice(0, 32), c = I.slice(32);
  for (const s of path.split('/').slice(1)) {
    const i = (parseInt(s) + 0x80000000) >>> 0, J = hmac512(c, cat(new Uint8Array([0]), k, ser32(i)));
    k = J.slice(0, 32); c = J.slice(32);
  }
  return k;
}

// --- Ed25519 (Solana y Monero) ---
const EP = 2n ** 255n - 19n, EL = 2n ** 252n + 27742317777372353535851937790883648493n;
const epow = (b, e, m = EP) => { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; };
const einv = a => epow(mod(a, EP), EP - 2n);
const ED = mod(-121665n * einv(121666n), EP);
const EI = epow(2n, (EP - 1n) / 4n);
function recoverX(y, sign) {
  const xx = mod((y * y - 1n) * einv(ED * y * y + 1n), EP); let x = epow(xx, (EP + 3n) / 8n);
  if (mod(x * x - xx, EP) !== 0n) x = mod(x * EI, EP);
  if (mod(x * x - xx, EP) !== 0n) throw new Error('punto inválido');
  if ((x & 1n) !== BigInt(sign)) x = EP - x;
  return x;
}
const EBY = mod(4n * einv(5n), EP), EBX = recoverX(EBY, 0);
const EB = [EBX, EBY, 1n, mod(EBX * EBY, EP)];
function eadd(P1, P2) {
  const [X1, Y1, Z1, T1] = P1, [X2, Y2, Z2, T2] = P2;
  const A = mod((Y1 - X1) * (Y2 - X2), EP), B = mod((Y1 + X1) * (Y2 + X2), EP), C = mod(T1 * 2n * ED * T2, EP), D = mod(Z1 * 2n * Z2, EP);
  const E = B - A, F = D - C, G2 = D + C, H = B + A;
  return [mod(E * F, EP), mod(G2 * H, EP), mod(F * G2, EP), mod(E * H, EP)];
}
function emul(k, Pt = EB) { let r = [0n, 1n, 1n, 0n], a = Pt; while (k > 0n) { if (k & 1n) r = eadd(r, a); a = eadd(a, a); k >>= 1n; } return r; }
function eenc(Pt) { const zi = einv(Pt[2]), x = mod(Pt[0] * zi, EP), y = mod(Pt[1] * zi, EP); const o = n2le(y); o[31] |= Number(x & 1n) << 7; return o; }
function ed25519Pub(seed) { // Solana: clave pública a partir de la semilla de 32 bytes (RFC 8032)
  const h = sha512(seed), a = h.slice(0, 32); a[0] &= 248; a[31] &= 127; a[31] |= 64;
  const pub = eenc(emul(le2n(a))); zero(h); zero(a); return pub;
}

// --- Monero ---
const XMRW = 'abbey abducts ability ablaze abnormal abort abrasive absorb abyss academy aces aching acidic acoustic acquire across actress acumen adapt addicted adept adhesive adjust adopt adrenalin adult adventure aerial afar affair afield afloat afoot afraid after against agenda aggravate agile aglow agnostic agony agreed ahead aided ailments aimless airport aisle ajar akin alarms album alchemy alerts algebra alkaline alley almost aloof alpine already also altitude alumni always amaze ambush amended amidst ammo amnesty among amply amused anchor android anecdote angled ankle annoyed answers antics anvil anxiety anybody apart apex aphid aplomb apology apply apricot aptitude aquarium arbitrary archer ardent arena argue arises army around arrow arsenic artistic ascend ashtray aside asked asleep aspire assorted asylum athlete atlas atom atrium attire auburn auctions audio august aunt austere autumn avatar avidly avoid awakened awesome awful awkward awning awoken axes axis axle aztec azure baby bacon badge baffles bagpipe bailed bakery balding bamboo banjo baptism basin batch bawled bays because beer befit begun behind being below bemused benches berries bested betting bevel beware beyond bias bicycle bids bifocals biggest bikini bimonthly binocular biology biplane birth biscuit bite biweekly blender blip bluntly boat bobsled bodies bogeys boil boldly bomb border boss both bounced bovine bowling boxes boyfriend broken brunt bubble buckets budget buffet bugs building bulb bumper bunch business butter buying buzzer bygones byline bypass cabin cactus cadets cafe cage cajun cake calamity camp candy casket catch cause cavernous cease cedar ceiling cell cement cent certain chlorine chrome cider cigar cinema circle cistern citadel civilian claim click clue coal cobra cocoa code coexist coffee cogs cohesive coils colony comb cool copy corrode costume cottage cousin cowl criminal cube cucumber cuddled cuffs cuisine cunning cupcake custom cycling cylinder cynical dabbing dads daft dagger daily damp dangerous dapper darted dash dating dauntless dawn daytime dazed debut decay dedicated deepest deftly degrees dehydrate deity dejected delayed demonstrate dented deodorant depth desk devoid dewdrop dexterity dialect dice diet different digit dilute dime dinner diode diplomat directed distance ditch divers dizzy doctor dodge does dogs doing dolphin domestic donuts doorway dormant dosage dotted double dove down dozen dreams drinks drowning drunk drying dual dubbed duckling dude duets duke dullness dummy dunes duplex duration dusted duties dwarf dwelt dwindling dying dynamite dyslexic each eagle earth easy eating eavesdrop eccentric echo eclipse economics ecstatic eden edgy edited educated eels efficient eggs egotistic eight either eject elapse elbow eldest eleven elite elope else eluded emails ember emerge emit emotion empty emulate energy enforce enhanced enigma enjoy enlist enmity enough enraged ensign entrance envy epoxy equip erase erected erosion error eskimos espionage essential estate etched eternal ethics etiquette evaluate evenings evicted evolved examine excess exhale exit exotic exquisite extra exult fabrics factual fading fainted faked fall family fancy farming fatal faulty fawns faxed fazed feast february federal feel feline females fences ferry festival fetches fever fewest fiat fibula fictional fidget fierce fifteen fight films firm fishing fitting five fixate fizzle fleet flippant flying foamy focus foes foggy foiled folding fonts foolish fossil fountain fowls foxes foyer framed friendly frown fruit frying fudge fuel fugitive fully fuming fungal furnished fuselage future fuzzy gables gadget gags gained galaxy gambit gang gasp gather gauze gave gawk gaze gearbox gecko geek gels gemstone general geometry germs gesture getting geyser ghetto ghost giant giddy gifts gigantic gills gimmick ginger girth giving glass gleeful glide gnaw gnome goat goblet godfather goes goggles going goldfish gone goodbye gopher gorilla gossip gotten gourmet governing gown greater grunt guarded guest guide gulp gumball guru gusts gutter guys gymnast gypsy gyrate habitat hacksaw haggled hairy hamburger happens hashing hatchet haunted having hawk haystack hazard hectare hedgehog heels hefty height hemlock hence heron hesitate hexagon hickory hiding highway hijack hiker hills himself hinder hippo hire history hitched hive hoax hobby hockey hoisting hold honked hookup hope hornet hospital hotel hounded hover howls hubcaps huddle huge hull humid hunter hurried husband huts hybrid hydrogen hyper iceberg icing icon identity idiom idled idols igloo ignore iguana illness imagine imbalance imitate impel inactive inbound incur industrial inexact inflamed ingested initiate injury inkling inline inmate innocent inorganic input inquest inroads insult intended inundate invoke inwardly ionic irate iris irony irritate island isolated issued italics itches items itinerary itself ivory jabbed jackets jaded jagged jailed jamming january jargon jaunt javelin jaws jazz jeans jeers jellyfish jeopardy jerseys jester jetting jewels jigsaw jingle jittery jive jobs jockey jogger joining joking jolted jostle journal joyous jubilee judge juggled juicy jukebox july jump junk jury justice juvenile kangaroo karate keep kennel kept kernels kettle keyboard kickoff kidneys king kiosk kisses kitchens kiwi knapsack knee knife knowledge knuckle koala laboratory ladder lagoon lair lakes lamb language laptop large last later launching lava lawsuit layout lazy lectures ledge leech left legion leisure lemon lending leopard lesson lettuce lexicon liar library licks lids lied lifestyle light likewise lilac limits linen lion lipstick liquid listen lively loaded lobster locker lodge lofty logic loincloth long looking lopped lordship losing lottery loudly love lower loyal lucky luggage lukewarm lullaby lumber lunar lurk lush luxury lymph lynx lyrics macro madness magically mailed major makeup malady mammal maps masterful match maul maverick maximum mayor maze meant mechanic medicate meeting megabyte melting memoir menu merger mesh metro mews mice midst mighty mime mirror misery mittens mixture moat mobile mocked mohawk moisture molten moment money moon mops morsel mostly motherly mouth movement mowing much muddy muffin mugged mullet mumble mundane muppet mural musical muzzle myriad mystery myth nabbing nagged nail names nanny napkin narrate nasty natural nautical navy nearby necklace needed negative neither neon nephew nerves nestle network neutral never newt nexus nibs niche niece nifty nightly nimbly nineteen nirvana nitrogen nobody nocturnal nodes noises nomad noodles northern nostril noted nouns novelty nowhere nozzle nuance nucleus nudged nugget nuisance null number nuns nurse nutshell nylon oaks oars oasis oatmeal obedient object obliged obnoxious observant obtains obvious occur ocean october odds odometer offend often oilfield ointment okay older olive olympics omega omission omnibus onboard oncoming oneself ongoing onion online onslaught onto onward oozed opacity opened opposite optical opus orange orbit orchid orders organs origin ornament orphans oscar ostrich otherwise otter ouch ought ounce ourselves oust outbreak oval oven owed owls owner oxidant oxygen oyster ozone pact paddles pager pairing palace pamphlet pancakes paper paradise pastry patio pause pavements pawnshop payment peaches pebbles peculiar pedantic peeled pegs pelican pencil people pepper perfect pests petals phase pheasants phone phrases physics piano picked pierce pigment piloted pimple pinched pioneer pipeline pirate pistons pitched pivot pixels pizza playful pledge pliers plotting plus plywood poaching pockets podcast poetry point poker polar ponies pool popular portents possible potato pouch poverty powder pram present pride problems pruned prying psychic public puck puddle puffin pulp pumpkins punch puppy purged push putty puzzled pylons pyramid python queen quick quote rabbits racetrack radar rafts rage railway raking rally ramped randomly rapid rarest rash rated ravine rays razor react rebel recipe reduce reef refer regular reheat reinvest rejoices rekindle relic remedy renting reorder repent request reruns rest return reunion revamp rewind rhino rhythm ribbon richly ridges rift rigid rims ringing riots ripped rising ritual river roared robot rockets rodent rogue roles romance roomy roped roster rotate rounded rover rowboat royal ruby rudely ruffled rugged ruined ruling rumble runway rural rustled ruthless sabotage sack sadness safety saga sailor sake salads sample sanity sapling sarcasm sash satin saucepan saved sawmill saxophone sayings scamper scenic school science scoop scrub scuba seasons second sedan seeded segments seismic selfish semifinal sensible september sequence serving session setup seventh sewage shackles shelter shipped shocking shrugged shuffled shyness siblings sickness sidekick sieve sifting sighting silk simplest sincerely sipped siren situated sixteen sizes skater skew skirting skulls skydive slackens sleepless slid slower slug smash smelting smidgen smog smuggled snake sneeze sniff snout snug soapy sober soccer soda software soggy soil solved somewhere sonic soothe soprano sorry southern sovereign sowed soya space speedy sphere spiders splendid spout sprig spud spying square stacking stellar stick stockpile strained stunning stylishly subtly succeed suddenly suede suffice sugar suitcase sulking summon sunken superior surfer sushi suture swagger swept swiftly sword swung syllabus symptoms syndrome syringe system taboo tacit tadpoles tagged tail taken talent tamper tanks tapestry tarnished tasked tattoo taunts tavern tawny taxi teardrop technical tedious teeming tell template tender tepid tequila terminal testing tether textbook thaw theatrics thirsty thorn threaten thumbs thwart ticket tidy tiers tiger tilt timber tinted tipsy tirade tissue titans toaster tobacco today toenail toffee together toilet token tolerant tomorrow tonic toolbox topic torch tossed total touchy towel toxic toyed trash trendy tribal trolling truth trying tsunami tubes tucks tudor tuesday tufts tugs tuition tulips tumbling tunnel turnip tusks tutor tuxedo twang tweezers twice twofold tycoon typist tyrant ugly ulcers ultimate umbrella umpire unafraid unbending uncle under uneven unfit ungainly unhappy union unjustly unknown unlikely unmask unnoticed unopened unplugs unquoted unrest unsafe until unusual unveil unwind unzip upbeat upcoming update upgrade uphill upkeep upload upon upper upright upstairs uptight upwards urban urchins urgent usage useful usher using usual utensils utility utmost utopia uttered vacation vague vain value vampire vane vapidly vary vastness vats vaults vector veered vegan vehicle vein velvet venomous verification vessel veteran vexed vials vibrate victim video viewpoint vigilant viking village vinegar violin vipers virtual visited vitals vivid vixen vocal vogue voice volcano vortex voted voucher vowels voyage vulture wade waffle wagtail waist waking wallets wanted warped washing water waveform waxing wayside weavers website wedge weekday weird welders went wept were western wetsuit whale when whipped whole wickets width wield wife wiggle wildly winter wipeout wiring wise withdrawn wives wizard wobbly woes woken wolf womanly wonders woozy worry wounded woven wrap wrist wrong yacht yahoo yanks yard yawning yearbook yellow yesterday yeti yields yodel yoga younger yoyo zapped zeal zebra zero zesty zigzags zinger zippers zodiac zombie zones zoom'.split(' ');
const CRCT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRCT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function xmrKeys(spendSeed) { // spendSeed: 32 bytes → clave de gasto reducida mod l, clave de vista = Keccak(gasto) mod l
  const s = n2le(le2n(spendSeed) % EL), v = n2le(le2n(keccak256(s)) % EL);
  return { spend: s, view: v, pubSpend: eenc(emul(le2n(s))), pubView: eenc(emul(le2n(v))) };
}
const XMR_ENC = [0, 2, 3, 5, 6, 7, 9, 10, 11];
function xmrB58(data) {
  let out = '';
  for (let i = 0; i < data.length; i += 8) {
    const blk = data.slice(i, i + 8); let n = b2n(blk), s = '';
    while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
    out += s.padStart(XMR_ENC[blk.length], '1');
  }
  return out;
}
function xmrAddress(k) { const d = cat(new Uint8Array([0x12]), k.pubSpend, k.pubView); return xmrB58(cat(d, keccak256(d).slice(0, 4))); }
// Monero: subdirecciones estándar (cuenta «major», índice «minor»). Feather y Monero GUI las encuentran solas al restaurar la frase de 25 palabras
// o al abrir una billetera solo-vista (dirección principal + clave de vista). m = Hs("SubAddr\0" ‖ a ‖ major ‖ minor) · D = (b+m)·G · C = a·D
const u32x = n => new Uint8Array([n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]);
function xmrSubaddress(k, major, minor = 0) {
  if (!(Number.isInteger(major) && major >= 0 && major < 1000 && Number.isInteger(minor) && minor >= 0 && minor < 100000)) throw new Error('Índice de subdirección Monero inválido');
  if (!major && !minor) return xmrAddress(k);
  const m = le2n(keccak256(cat(utf8('SubAddr'), new Uint8Array([0]), k.view, u32x(major), u32x(minor)))) % EL;
  const d = (le2n(k.spend) + m) % EL, data = cat(new Uint8Array([0x2a]), eenc(emul(d)), eenc(emul(le2n(k.view) * d % EL)));
  return xmrB58(cat(data, keccak256(data).slice(0, 4)));
}
// Valida una dirección Monero (principal «4…» o subdirección «8…»): alfabeto, largo, prefijo de red y suma de control
function xmrCheckAddr(s) {
  s = String(s || '').trim(); if (s.length !== 95 || !/^[48][1-9A-HJ-NP-Za-km-z]+$/.test(s)) return null;
  const out = [];
  for (let i = 0; i < s.length; i += 11) {
    const blk = s.slice(i, i + 11), len = XMR_ENC.indexOf(blk.length); if (len < 1) return null;
    let n = 0n; for (const c of blk) { const v = B58.indexOf(c); if (v < 0) return null; n = n * 58n + BigInt(v); }
    if (n >= 1n << BigInt(8 * len)) return null;
    for (let j = len - 1; j >= 0; j--) out.push(Number((n >> BigInt(8 * j)) & 255n));
  }
  const b = Uint8Array.from(out); if (b.length !== 69 || (b[0] !== 0x12 && b[0] !== 0x2a)) return null;
  const c = keccak256(b.slice(0, 65)).slice(0, 4); if (!c.every((v, i) => v === b[65 + i])) return null;
  return { sub: b[0] === 0x2a, spend: b.slice(1, 33), view: b.slice(33, 65) };
}
// Altura de restauración aproximada a partir de una fecha (siempre un poco ANTES: así Feather no se saltea nada).
// Referencia real: bloque 3636176 = 2026-03-23 02:47:33 UTC (≈120 s por bloque). Margen de 2 días hacia atrás.
const XMR_REF = [3636176, 1774234053];
function xmrRestoreHeight(date) {
  const t = Math.floor(new Date(date).getTime() / 1000); if (!Number.isFinite(t)) throw new Error('Fecha inválida');
  const dt = t - XMR_REF[1]; return Math.max(1, XMR_REF[0] + Math.floor(dt / (dt >= 0 ? 121 : 119)) - 1440);
}
// Ficha para abrir una billetera SOLO-VISTA en Feather (ve el saldo; no puede mover fondos)
function xmrViewOnly(seed, date) {
  const m = xmrSpendFromSeed(seed), k = xmrKeys(m), o = { address: xmrAddress(k), view: hex(k.view), height: xmrRestoreHeight(date), accounts: [] };
  for (let i = 0; i < MAXACC; i++) o.accounts.push(xmrSubaddress(k, i, 0));
  zero(m); zero(k.spend); zero(k.view); return o;
}
function xmrMnemonic(spend) { // 24 palabras + palabra de control (formato estándar de Monero)
  const n = XMRW.length, w = []; const dv = new DataView(spend.buffer, spend.byteOffset, 32);
  for (let i = 0; i < 8; i++) {
    const v = dv.getUint32(i * 4, true), w1 = v % n, w2 = (Math.floor(v / n) + w1) % n, w3 = (Math.floor(Math.floor(v / n) / n) + w2) % n;
    w.push(XMRW[w1], XMRW[w2], XMRW[w3]);
  }
  const chk = crc32(utf8(w.map(x => x.slice(0, 3)).join(''))) % w.length; w.push(w[chk]); return w.join(' ');
}

// --- Sui y Aptos (ed25519): direcciones con BLAKE2b-256 y SHA3-256 ---
const B2IV = [0x6a09e667f3bcc908n, 0xbb67ae8584caa73bn, 0x3c6ef372fe94f82bn, 0xa54ff53a5f1d36f1n, 0x510e527fade682d1n, 0x9b05688c2b3e6c1fn, 0x1f83d9abfb41bd6bn, 0x5be0cd19137e2179n];
const B2S = [[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],[14,10,4,8,9,15,13,6,1,12,0,2,11,7,5,3],[11,8,12,0,5,2,15,13,10,14,3,6,7,1,9,4],[7,9,3,1,13,12,11,14,2,6,5,10,4,0,15,8],[9,0,5,7,2,4,10,15,14,1,11,12,6,8,3,13],[2,12,6,10,0,11,8,3,4,13,7,5,15,14,1,9],[12,5,1,15,14,13,4,10,0,7,6,3,9,2,8,11],[13,11,7,14,12,1,3,9,5,0,15,4,8,6,2,10],[6,15,14,9,11,3,0,8,12,2,13,7,1,4,10,5],[10,2,8,4,7,6,1,5,15,11,9,14,3,12,13,0]];
function blake2b256(msg) {
  const rotr = (x, n) => ((x >> BigInt(n)) | (x << BigInt(64 - n))) & M64, h = B2IV.slice(); h[0] ^= 0x01010020n;
  const nb = Math.max(1, Math.ceil(msg.length / 128));
  for (let bi = 0; bi < nb; bi++) {
    const blk = new Uint8Array(128); blk.set(msg.slice(bi * 128, bi * 128 + 128)); const last = bi === nb - 1;
    const m = []; for (let i = 0; i < 16; i++) { let v = 0n; for (let b = 7; b >= 0; b--) v = (v << 8n) | BigInt(blk[i * 8 + b]); m.push(v); }
    const v = h.concat(B2IV); v[12] ^= BigInt(last ? msg.length : (bi + 1) * 128); if (last) v[14] ^= M64;
    const G = (a, b, c, d, x, y) => { v[a] = (v[a] + v[b] + x) & M64; v[d] = rotr(v[d] ^ v[a], 32); v[c] = (v[c] + v[d]) & M64; v[b] = rotr(v[b] ^ v[c], 24); v[a] = (v[a] + v[b] + y) & M64; v[d] = rotr(v[d] ^ v[a], 16); v[c] = (v[c] + v[d]) & M64; v[b] = rotr(v[b] ^ v[c], 63); };
    for (let r = 0; r < 12; r++) { const s = B2S[r % 10]; G(0, 4, 8, 12, m[s[0]], m[s[1]]); G(1, 5, 9, 13, m[s[2]], m[s[3]]); G(2, 6, 10, 14, m[s[4]], m[s[5]]); G(3, 7, 11, 15, m[s[6]], m[s[7]]); G(0, 5, 10, 15, m[s[8]], m[s[9]]); G(1, 6, 11, 12, m[s[10]], m[s[11]]); G(2, 7, 8, 13, m[s[12]], m[s[13]]); G(3, 4, 9, 14, m[s[14]], m[s[15]]); }
    for (let i = 0; i < 8; i++) h[i] ^= v[i] ^ v[i + 8];
  }
  const o = new Uint8Array(32); for (let i = 0; i < 4; i++) { let x = h[i]; for (let b = 0; b < 8; b++) { o[i * 8 + b] = Number(x & 0xffn); x >>= 8n; } } return o;
}
function sha3_256(msg) { // SHA3-256 (FIPS 202): igual que keccak256 pero con relleno 0x06
  const rate = 136, pad = rate - (msg.length % rate), p = new Uint8Array(msg.length + pad); p.set(msg); p[msg.length] ^= 0x06; p[p.length - 1] ^= 0x80;
  const A = new Array(25).fill(0n);
  for (let off = 0; off < p.length; off += rate) { for (let i = 0; i < rate / 8; i++) { let v = 0n; for (let b = 7; b >= 0; b--) v = (v << 8n) | BigInt(p[off + i * 8 + b]); A[i] ^= v; } keccakF(A); }
  const o = new Uint8Array(32); for (let i = 0; i < 4; i++) { let v = A[i]; for (let b = 0; b < 8; b++) { o[i * 8 + b] = Number(v & 0xffn); v >>= 8n; } } return o;
}
const suiAddress = pub => '0x' + hex(blake2b256(cat(new Uint8Array([0]), pub)));
const aptAddress = pub => '0x' + hex(sha3_256(cat(pub, new Uint8Array([0]))));
function bech32Bytes(hrp, bytes) { // bech32 (BIP-173) de bytes crudos; lo usa la clave de Sui «suiprivkey1…»
  let acc = 0, bits = 0; const data = [];
  for (const b of bytes) { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; data.push((acc >> bits) & 31); } acc &= (1 << bits) - 1; }
  if (bits) data.push((acc << (5 - bits)) & 31);
  const hx = [...hrp].map(c => c.charCodeAt(0) >> 5).concat([0], [...hrp].map(c => c.charCodeAt(0) & 31)), pm = bech32Polymod(hx.concat(data, [0, 0, 0, 0, 0, 0])) ^ 1, chk = [];
  for (let i = 0; i < 6; i++) chk.push((pm >>> (5 * (5 - i))) & 31); return hrp + '1' + data.concat(chk).map(x => BECH[x]).join('');
}
const suiSecret = k => bech32Bytes('suiprivkey', cat(new Uint8Array([0]), k));

// --- Cuentas derivadas de una misma frase ---
const PATHS = { evm: "m/44'/60'/0'/0/0", tron: "m/44'/195'/0'/0/0", btc: "m/84'/0'/0'/0/0", zec: "m/44'/133'/0'/0/0", sol: "m/44'/501'/0'/0'", ton: "m/44'/607'/0'", near: "m/44'/397'/0'" };
// TON: billetera v4R2 (código estándar; se usa solo su hash y profundidad). Dirección «UQ…» (no rebotable, la recomendada para recibir).
const TON_V4R2_CODE_HASH = 'feb5ff6820e2ff0d9483e7e0d62c817d846789fb4ae580c878866d959dabd5c0', TON_V4R2_CODE_DEPTH = 7;
function crc16x(b) { let c = 0; for (const x of b) { c ^= x << 8; for (let i = 0; i < 8; i++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; } return c; }
function tonAddress(pub) {
  const data = new Uint8Array(41); data.set([0x29, 0xA9, 0xA3, 0x17], 4); data.set(pub, 8); data[40] = 0x40; // seqno 0 | subwallet 698983191 | clave | bit 0 + terminador
  const dh = sha256(cat(new Uint8Array([0, 81]), data));
  const si = sha256(cat(new Uint8Array([2, 1, 0x34, 0, TON_V4R2_CODE_DEPTH, 0, 0]), fromHex(TON_V4R2_CODE_HASH), dh));
  const raw = cat(new Uint8Array([0x51, 0]), si), full = cat(raw, new Uint8Array([crc16x(raw) >> 8, crc16x(raw) & 255]));
  return btoa(String.fromCharCode(...full)).replace(/\+/g, '-').replace(/\//g, '_');
}
function xmrSpendFromSeed(seed) { return hmac512(utf8('HTF Monero v1'), seed).slice(0, 32); }
function evmFromPriv(pk) {
  const Q = pmul(b2n(pk)), pub = new Uint8Array(64); pub.set(big2bytes(Q[0]), 0); pub.set(big2bytes(Q[1]), 32);
  return checksum(hex(keccak256(pub).slice(12)));
}
// Cuentas 1–10 de la misma frase (la cuenta 1 = índice 0 = la de siempre). Zcash: cuenta N = m/44'/133'/0'/0/(N-1) (la cuenta 1 es la de siempre). Monero: cuenta N = subdirección estándar (N-1, 0).
const MAXACC = 10;
function pathAt(fam, i) {
  if (!(i >= 0 && i < MAXACC)) throw new Error('Cuenta fuera de rango');
  if (fam === 'evm') return "m/44'/60'/0'/0/" + i; if (fam === 'tron') return "m/44'/195'/0'/0/" + i; if (fam === 'btc') return "m/84'/0'/0'/0/" + i;
  if (fam === 'sol') return "m/44'/501'/" + i + "'/0'"; if (fam === 'ton') return "m/44'/607'/" + i + "'"; if (fam === 'near') return "m/44'/397'/" + i + "'";
  if (fam === 'sui') return "m/44'/784'/" + i + "'/0'/0'"; if (fam === 'apt') return "m/44'/637'/" + i + "'/0'/0'";
  if (fam === 'ltc') return "m/84'/2'/0'/0/" + i; if (fam === 'zec') return "m/44'/133'/0'/0/" + i; if (fam === 'xrp') return "m/44'/144'/0'/0/" + i; if (fam === 'xlm') return "m/44'/148'/" + i + "'";
  if (i !== 0) throw new Error('Esta red solo tiene la cuenta 1'); return PATHS[fam];
}
function privAt(seed, fam, i) { return (fam === 'sol' || fam === 'ton' || fam === 'near' || fam === 'xlm' || fam === 'sui' || fam === 'apt') ? slip10Ed(seed, pathAt(fam, i)) : bip32Path(seed, pathAt(fam, i)); }
function addrFromPriv(fam, k) {
  if (fam === 'evm') return evmFromPriv(k); if (fam === 'tron') return tronAddress(evmFromPriv(k)); if (fam === 'btc') return btcAddress(k);
  if (fam === 'sui') return suiAddress(ed25519Pub(k)); if (fam === 'apt') return aptAddress(ed25519Pub(k));
  if (fam === 'sol') return b58(ed25519Pub(k)); if (fam === 'near') return hex(ed25519Pub(k)); if (fam === 'ton') return tonAddress(ed25519Pub(k)); if (fam === 'ltc') return ltcAddress(k); if (fam === 'xrp') return xrpAddress(k); if (fam === 'xlm') return xlmAddress(ed25519Pub(k)); throw new Error('Red sin firma');
}
// Devuelve las direcciones; las claves privadas NO se guardan: se vuelven a derivar al pedirlas.
function addressesFromSeed(seed, i = 0) {
  const a = {}, e = bip32Path(seed, pathAt('evm', i)); a.evm = evmFromPriv(e); zero(e);
  const t = bip32Path(seed, pathAt('tron', i)); a.tron = tronAddress(evmFromPriv(t)); zero(t);
  const b = bip32Path(seed, pathAt('btc', i)); a.btc = btcAddress(b); zero(b);
  const lt = bip32Path(seed, pathAt('ltc', i)); a.ltc = ltcAddress(lt); zero(lt);
  const xr = bip32Path(seed, pathAt('xrp', i)); a.xrp = xrpAddress(xr); zero(xr);
  const xl = slip10Ed(seed, pathAt('xlm', i)); a.xlm = xlmAddress(ed25519Pub(xl)); zero(xl);
  const su = slip10Ed(seed, pathAt('sui', i)); a.sui = suiAddress(ed25519Pub(su)); zero(su);
  const ap = slip10Ed(seed, pathAt('apt', i)); a.apt = aptAddress(ed25519Pub(ap)); zero(ap);
  const z = bip32Path(seed, pathAt('zec', i)); a.zec = zecAddress(z); zero(z);
  const s = slip10Ed(seed, pathAt('sol', i)); a.sol = b58(ed25519Pub(s)); zero(s);
  const tn = slip10Ed(seed, pathAt('ton', i)); a.ton = tonAddress(ed25519Pub(tn)); zero(tn);
  const nr = slip10Ed(seed, pathAt('near', i)); a.near = hex(ed25519Pub(nr)); zero(nr);
  { const m = xmrSpendFromSeed(seed), k = xmrKeys(m); a.xmr = xmrSubaddress(k, i, 0); zero(m); zero(k.spend); zero(k.view); }
  return a;
}
function keysFromSeed(seed, net, i = 0) { // formato nativo de cada red, listo para importar
  if (net === 'evm' || net === 'tron') { const k = bip32Path(seed, pathAt(net, i)); const o = [['Clave privada (hex)', hex(k)]]; zero(k); return o; }
  if (net === 'sui') { const k = slip10Ed(seed, pathAt('sui', i)); const o = [['Clave privada (formato Sui: suiprivkey1…)', suiSecret(k)], ['Clave privada (hex)', hex(k)]]; zero(k); return o; }
  if (net === 'apt') { const k = slip10Ed(seed, pathAt('apt', i)); const o = [['Clave privada (hex; en Petra: importar clave privada)', '0x' + hex(k)], ['Formato AIP-80', 'ed25519-priv-0x' + hex(k)]]; zero(k); return o; }
  if (net === 'btc') { const k = bip32Path(seed, pathAt('btc', i)); const o = [['Clave WIF (SegWit: en Electrum, anteponer p2wpkh:)', wif(k)]]; zero(k); return o; }
  if (net === 'ltc') { const k = bip32Path(seed, pathAt('ltc', i)); const o = [['Clave WIF (SegWit: en Electrum-LTC, anteponer p2wpkh:)', ltcWif(k)]]; zero(k); return o; }
  if (net === 'xrp') { const k = bip32Path(seed, pathAt('xrp', i)); const o = [['Clave privada (hex; en xrpl.js se usa «00» + esta clave)', hex(k)]]; zero(k); return o; }
  if (net === 'xlm') { const k = slip10Ed(seed, pathAt('xlm', i)), o = [['Clave secreta (S…, formato Stellar)', xlmSecret(k)], ['Semilla (hex, 32 bytes)', hex(k)]]; zero(k); return o; }
  if (net === 'zec') { const k = bip32Path(seed, pathAt('zec', i)); const o = [['Clave WIF (transparente · en Zashi/YWallet: importar clave privada)', wif(k)]]; zero(k); return o; }
  if (net === 'sol') {
    const k = slip10Ed(seed, pathAt('sol', i)), pub = ed25519Pub(k), o = [['Clave privada (base58, formato Phantom/Solflare)', b58(cat(k, pub))], ['Semilla (hex, 32 bytes)', hex(k)]]; zero(k); return o;
  }
  if (net === 'ton') { const k = slip10Ed(seed, pathAt('ton', i)), o = [['Clave privada (hex, 32 bytes)', hex(k)]]; zero(k); return o; }
  if (net === 'near') { const k = slip10Ed(seed, pathAt('near', i)), pub = ed25519Pub(k), o = [['Clave privada (formato NEAR CLI/wallets)', 'ed25519:' + b58(cat(k, pub))], ['Semilla (hex, 32 bytes)', hex(k)]]; zero(k); return o; }
  if (net === 'xmr') {
    const m = xmrSpendFromSeed(seed), k = xmrKeys(m), o = [['Frase Monero de 25 palabras', xmrMnemonic(k.spend)], ['Clave de gasto (hex)', hex(k.spend)], ['Clave de vista (hex)', hex(k.view)], ['Dirección principal (para Feather solo-vista)', xmrAddress(k)]];
    if (i > 0) o.push(['Dirección de esta cuenta (subdirección ' + i + ',0)', xmrSubaddress(k, i, 0)]); zero(m); zero(k.spend); zero(k.view); return o;
  }
  throw new Error('red desconocida');
}

// --- Contraseña de LA APP: cifra solo las direcciones públicas (nunca la semilla) ---
const VIEW_ITER = 600000;
async function viewKey(pw, salt, iter, usage) {
  const k = await crypto.subtle.importKey('raw', utf8(String(pw).normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, [usage]);
}
async function viewSeal(accts, pw, vaultAddr, iter = VIEW_ITER) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await viewKey(pw, salt, iter, 'encrypt');
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8('htf-view:' + String(vaultAddr).toLowerCase()) }, key, utf8(JSON.stringify({ a: accts }))));
  return { v: 1, kdf: 'pbkdf2-sha256', i: iter, salt: hex(salt), iv: hex(iv), ct: hex(ct) };
}
async function viewOpen(view, pw, vaultAddr) {
  if (!view || view.v !== 1 || view.kdf !== 'pbkdf2-sha256' || !(view.i >= 100000 && view.i <= 5000000)) throw new Error('Esta bóveda no tiene contraseña de la app o el formato no es válido.');
  try {
    const key = await viewKey(pw, fromHex(view.salt), view.i, 'decrypt');
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromHex(view.iv), additionalData: utf8('htf-view:' + String(vaultAddr).toLowerCase()) }, key, fromHex(view.ct));
    const o = JSON.parse(new TextDecoder().decode(pt)); if (!o || !Array.isArray(o.a) || !o.a.length || o.a.length > 10) throw 0; return o.a;
  } catch (e) { throw new Error('Contraseña de la app incorrecta.'); }
}

// --- 2FA: llave de firma (algo que TENÉS) + capa interna AES-256-GCM (resistente a computadoras cuánticas) ---
function bech32BytesDecode(str, hrp) {
  const s = String(str).trim().toLowerCase(), p = s.lastIndexOf('1'); if (p < 1 || s.slice(0, p) !== hrp) throw new Error('No es una llave de firma de HTF.');
  const d = [...s.slice(p + 1)].map(c => BECH.indexOf(c)); if (d.some(x => x < 0) || d.length < 7) throw new Error('La llave tiene caracteres inválidos.');
  const hx = [...hrp].map(c => c.charCodeAt(0) >> 5).concat([0], [...hrp].map(c => c.charCodeAt(0) & 31));
  if (bech32Polymod(hx.concat(d)) !== 1) throw new Error('La llave de firma está mal copiada (falla la verificación). Revisá cada carácter.');
  let acc = 0, bits = 0; const o = []; for (const x of d.slice(0, -6)) { acc = (acc << 5) | x; bits += 5; if (bits >= 8) { bits -= 8; o.push((acc >> bits) & 255); } acc &= (1 << bits) - 1; }
  return new Uint8Array(o);
}
const LLAVE_HRP = 'htf2fa';
const llaveStr = L => bech32Bytes(LLAVE_HRP, L);
function llaveParse(txt) { const m = String(txt || '').toLowerCase().replace(/[\s\-]+/g, '').match(/htf2fa1[02-9ac-hj-np-z]{58}/); if (!m) throw new Error('Falta la llave de firma (2FA): abrí el archivo htf-llave-firma-….txt o pegá el código «htf2fa1…».'); const L = bech32BytesDecode(m[0], LLAVE_HRP); if (L.length !== 32) throw new Error('Llave de firma inválida.'); return L; }
const llaveFp = L => hex(sha256(cat(utf8('htf-2fa-fp'), L))).slice(0, 8);
const pw2fa = (pw, L) => String(pw).normalize('NFKC') + '\u001fHTF2FA\u001f' + hex(L);   // contraseña de ENVÍO + llave: hacen falta las dos
async function q256Key(P, salt, usage) {
  const k = await crypto.subtle.importKey('raw', utf8(P), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, [usage]);
}
// Crea la bóveda: frase → AES-256-GCM (capa cuántica) → keystore scrypt. Clave = contraseña de ENVÍO + llave de firma.
async function vaultSeal2(entropy, address, pw, L, n) {
  const P = pw2fa(pw, L), salt = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12));
  const inner = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8('htf-q:' + address.toLowerCase()) }, await q256Key(P, salt, 'encrypt'), entropy));
  const ks = await keystoreScrypt(inner, address, P, rand, n);
  ks.htfq = { v: 1, alg: 'aes-256-gcm+pbkdf2-sha256-600k', salt: hex(salt), iv: hex(iv), k2: llaveFp(L) }; return ks;
}
// Abre cualquier bóveda (nueva con 2FA o antigua sin ella)
function vaultNeeds2fa(text) { try { const j = typeof text === 'string' ? JSON.parse(text) : text; return !!(j && j.htfq && j.htfq.k2); } catch { return false; } }
async function vaultDecrypt(text, pw, llaveTxt) {
  let j; try { j = typeof text === 'string' ? JSON.parse(text.trim()) : text; } catch { throw new Error('El texto no es un JSON válido.'); }
  if (!j || !j.htfq) return decryptKeystore(j, pw, crypto.subtle);
  const q = j.htfq; if (q.v !== 1) throw new Error('Versión de bóveda desconocida.');
  if (!/^[0-9a-f]{64}$/i.test(q.salt || '') || !/^[0-9a-f]{24}$/i.test(q.iv || '') || !/^[0-9a-f]{8}$/i.test(q.k2 || '')) throw new Error('La capa interna de la bóveda está dañada o fue alterada.');
  const L = llaveParse(llaveTxt); if (llaveFp(L) !== q.k2) { zero(L); throw new Error('Esa llave de firma NO es la de esta bóveda.'); }
  const P = pw2fa(pw, L); zero(L);
  const r = await decryptKeystore(j, P, crypto.subtle);
  let e; try { e = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromHex(q.iv), additionalData: utf8('htf-q:0x' + String(j.address).toLowerCase()) }, await q256Key(P, fromHex(q.salt), 'decrypt'), r.bytes)); }
  catch { zero(r.bytes); throw new Error('La capa interna de la bóveda está dañada o fue alterada.'); }
  zero(r.bytes); r.bytes = e; r.pp = !!(j.htf && j.htf.pp); return r;
}

// --- ZIP sin compresión (para descargar todo en un solo archivo) ---
function makeZip(files) {
  const parts = [], cd = [], d = new Date();
  const dosT = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dosD = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  let off = 0;
  const u16 = v => [v & 255, v >>> 8 & 255], u32 = v => [v & 255, v >>> 8 & 255, v >>> 16 & 255, v >>> 24 & 255];
  for (const f of files) {
    const nm = utf8(f.name), crc = crc32(f.data), sz = f.data.length;
    const lh = Uint8Array.from([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(dosT), ...u16(dosD), ...u32(crc), ...u32(sz), ...u32(sz), ...u16(nm.length), ...u16(0)]);
    parts.push(lh, nm, f.data);
    cd.push(Uint8Array.from([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(dosT), ...u16(dosD), ...u32(crc), ...u32(sz), ...u32(sz), ...u16(nm.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nm);
    off += lh.length + nm.length + sz;
  }
  const cdSize = cd.reduce((s2, x) => s2 + x.length, 0);
  const end = Uint8Array.from([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(off), ...u16(0)]);
  return new Blob([...parts, ...cd, end], { type: 'application/zip' });
}

// ================= Datos de redes =================

async function decryptKeystore(text, password, subtle) {
  let ks;
  try { ks = typeof text === 'string' ? JSON.parse(text.trim()) : text; } catch { throw new Error('El texto no es un JSON válido.'); }
  const c = ks && (ks.crypto || ks.Crypto);
  if (!c || !c.kdfparams) throw new Error('No parece un keystore v3.');
  if (c.cipher !== 'aes-128-ctr') throw new Error('Cifrado no soportado: ' + c.cipher);
  const kp = c.kdfparams, okInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, isHex = (v, n) => typeof v === 'string' && /^[0-9a-fA-F]+$/.test(v) && (!n || v.length === n);
  if (!isHex(c.ciphertext) || c.ciphertext.length > 256 || !isHex(c.mac, 64) || !c.cipherparams || !isHex(c.cipherparams.iv, 32) || !isHex(kp.salt) || kp.salt.length < 16 || kp.salt.length > 128) throw new Error('El archivo está dañado o fue alterado (campos de cifrado inválidos).');
  if (c.kdf === 'scrypt' && !(okInt(kp.n, 1024, 1048576) && okInt(kp.r, 1, 32) && okInt(kp.p, 1, 16) && (kp.dklen == null || kp.dklen === 32))) throw new Error('Parámetros de cifrado fuera de rango: el archivo está dañado o fue alterado.');
  if (c.kdf === 'pbkdf2' && !(okInt(kp.c, 1000, 10000000) && (kp.dklen == null || kp.dklen === 32))) throw new Error('Parámetros de cifrado fuera de rango: el archivo está dañado o fue alterado.');
  const pwb = new TextEncoder().encode(password); let dk;
  if (c.kdf === 'scrypt') {
    if (128 * kp.r * kp.n > 600 * 1024 * 1024) throw new Error('Este keystore pide demasiada memoria para este dispositivo; abrilo en una computadora.');
    dk = await scrypt(pwb, fromHex(kp.salt), kp.n, kp.r, kp.p, 32);
  } else if (c.kdf === 'pbkdf2' && kp.prf === 'hmac-sha256') {
    dk = await pbkdf2Raw(pwb, fromHex(kp.salt), kp.c, 32);
  } else throw new Error('Tipo de cifrado no soportado: ' + c.kdf);
  pwb.fill(0);
  const ct = fromHex(c.ciphertext);
  const macIn = new Uint8Array(16 + ct.length); macIn.set(dk.slice(16, 32)); macIn.set(ct, 16);
  { const mc = keccak256(macIn), mv = fromHex(c.mac.toLowerCase()); let df = mc.length ^ mv.length; for (let i = 0; i < mc.length; i++) df |= mc[i] ^ (mv[i] | 0); if (df) { dk.fill(0); throw new Error('Contraseña incorrecta (o el texto está incompleto).'); } }
  const aes = await subtle.importKey('raw', dk.slice(0, 16), { name: 'AES-CTR' }, false, ['decrypt']);
  const pk = new Uint8Array(await subtle.decrypt({ name: 'AES-CTR', counter: fromHex(c.cipherparams.iv), length: 128 }, aes, ct));
  dk.fill(0);
  if (ks.htf || ks.htfq) return { vault: true, bytes: pk, address: String(ks.address || '').toLowerCase(), pp: !!(ks.htf && ks.htf.pp) };
  const w = fromPrivate(pk);
  if (ks.address && w.address.slice(2).toLowerCase() !== ks.address.toLowerCase()) throw new Error('La dirección descifrada no coincide con la del keystore.');
  return { bytes: pk, wallet: w };
}

// ================= scrypt (RFC 7914) + keystore v3 con scrypt =================
async function pbkdf2Raw(pw, salt, iters, len) {
  const k = await crypto.subtle.importKey('raw', pw, 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iters, hash: 'SHA-256' }, k, len * 8));
}
function salsa8(B) {
  let x0 = B[0], x1 = B[1], x2 = B[2], x3 = B[3], x4 = B[4], x5 = B[5], x6 = B[6], x7 = B[7],
      x8 = B[8], x9 = B[9], x10 = B[10], x11 = B[11], x12 = B[12], x13 = B[13], x14 = B[14], x15 = B[15], u;
  for (let i = 0; i < 8; i += 2) {
    u = x0 + x12 | 0; x4 ^= u << 7 | u >>> 25;  u = x4 + x0 | 0; x8 ^= u << 9 | u >>> 23;
    u = x8 + x4 | 0; x12 ^= u << 13 | u >>> 19; u = x12 + x8 | 0; x0 ^= u << 18 | u >>> 14;
    u = x5 + x1 | 0; x9 ^= u << 7 | u >>> 25;  u = x9 + x5 | 0; x13 ^= u << 9 | u >>> 23;
    u = x13 + x9 | 0; x1 ^= u << 13 | u >>> 19; u = x1 + x13 | 0; x5 ^= u << 18 | u >>> 14;
    u = x10 + x6 | 0; x14 ^= u << 7 | u >>> 25; u = x14 + x10 | 0; x2 ^= u << 9 | u >>> 23;
    u = x2 + x14 | 0; x6 ^= u << 13 | u >>> 19; u = x6 + x2 | 0; x10 ^= u << 18 | u >>> 14;
    u = x15 + x11 | 0; x3 ^= u << 7 | u >>> 25; u = x3 + x15 | 0; x7 ^= u << 9 | u >>> 23;
    u = x7 + x3 | 0; x11 ^= u << 13 | u >>> 19; u = x11 + x7 | 0; x15 ^= u << 18 | u >>> 14;
    u = x0 + x3 | 0; x1 ^= u << 7 | u >>> 25;  u = x1 + x0 | 0; x2 ^= u << 9 | u >>> 23;
    u = x2 + x1 | 0; x3 ^= u << 13 | u >>> 19; u = x3 + x2 | 0; x0 ^= u << 18 | u >>> 14;
    u = x5 + x4 | 0; x6 ^= u << 7 | u >>> 25;  u = x6 + x5 | 0; x7 ^= u << 9 | u >>> 23;
    u = x7 + x6 | 0; x4 ^= u << 13 | u >>> 19; u = x4 + x7 | 0; x5 ^= u << 18 | u >>> 14;
    u = x10 + x9 | 0; x11 ^= u << 7 | u >>> 25; u = x11 + x10 | 0; x8 ^= u << 9 | u >>> 23;
    u = x8 + x11 | 0; x9 ^= u << 13 | u >>> 19; u = x9 + x8 | 0; x10 ^= u << 18 | u >>> 14;
    u = x15 + x14 | 0; x12 ^= u << 7 | u >>> 25; u = x12 + x15 | 0; x13 ^= u << 9 | u >>> 23;
    u = x13 + x12 | 0; x14 ^= u << 13 | u >>> 19; u = x14 + x13 | 0; x15 ^= u << 18 | u >>> 14;
  }
  B[0] += x0; B[1] += x1; B[2] += x2; B[3] += x3; B[4] += x4; B[5] += x5; B[6] += x6; B[7] += x7;
  B[8] += x8; B[9] += x9; B[10] += x10; B[11] += x11; B[12] += x12; B[13] += x13; B[14] += x14; B[15] += x15;
}
function blockMix(B, Y, T, r) {
  T.set(B.subarray((2 * r - 1) * 16, 2 * r * 16));
  for (let i = 0; i < 2 * r; i++) {
    for (let k = 0; k < 16; k++) T[k] ^= B[i * 16 + k];
    salsa8(T); Y.set(T, i * 16);
  }
  for (let i = 0; i < r; i++) {
    B.set(Y.subarray(2 * i * 16, 2 * i * 16 + 16), i * 16);
    B.set(Y.subarray((2 * i + 1) * 16, (2 * i + 1) * 16 + 16), (r + i) * 16);
  }
}
async function scrypt(pw, salt, N, r, p, dkLen) {
  if (N < 2 || (N & (N - 1)) !== 0) throw new Error('Parámetro N de scrypt inválido');
  const W = 32 * r, b8 = await pbkdf2Raw(pw, salt, 1, p * 128 * r);
  const dvb = new DataView(b8.buffer), B = new Uint32Array(p * W);
  for (let i = 0; i < B.length; i++) B[i] = dvb.getUint32(i * 4, true);
  const V = new Uint32Array(W * N), X = new Uint32Array(W), Y = new Uint32Array(W), T = new Uint32Array(16);
  const tick = () => new Promise(res => setTimeout(res, 0));
  for (let pi = 0; pi < p; pi++) {
    X.set(B.subarray(pi * W, pi * W + W));
    for (let i = 0; i < N; i++) { V.set(X, i * W); blockMix(X, Y, T, r); if ((i & 8191) === 8191) await tick(); }
    for (let i = 0; i < N; i++) {
      const vo = (X[(2 * r - 1) * 16] & (N - 1)) * W;
      for (let k = 0; k < W; k++) X[k] ^= V[vo + k];
      blockMix(X, Y, T, r); if ((i & 8191) === 8191) await tick();
    }
    B.set(X, pi * W);
  }
  V.fill(0); X.fill(0); Y.fill(0);
  for (let i = 0; i < B.length; i++) dvb.setUint32(i * 4, B[i], true);
  B.fill(0);
  const out = await pbkdf2Raw(pw, b8, 1, dkLen); b8.fill(0);
  return out;
}
async function keystoreScrypt(privBytes, address, password, rnd, n) {
  const salt = rnd(32), iv = rnd(16), idb = rnd(16), pwb = new TextEncoder().encode(password);
  const dk = await scrypt(pwb, salt, n, 8, 1, 32); pwb.fill(0);
  const aes = await crypto.subtle.importKey('raw', dk.slice(0, 16), { name: 'AES-CTR' }, false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CTR', counter: iv, length: 128 }, aes, privBytes));
  const macIn = new Uint8Array(16 + ct.length); macIn.set(dk.slice(16, 32)); macIn.set(ct, 16); dk.fill(0);
  idb[6] = (idb[6] & 0x0f) | 0x40; idb[8] = (idb[8] & 0x3f) | 0x80;
  const u = hex(idb);
  return { version: 3, id: `${u.slice(0, 8)}-${u.slice(8, 12)}-${u.slice(12, 16)}-${u.slice(16, 20)}-${u.slice(20)}`, address: address.slice(2).toLowerCase(),
    crypto: { ciphertext: hex(ct), cipherparams: { iv: hex(iv) }, cipher: 'aes-128-ctr', kdf: 'scrypt', kdfparams: { dklen: 32, n, p: 1, r: 8, salt: hex(salt) }, mac: hex(keccak256(macIn)) } };
}
function kdfLines(encJson) {
  try {
    const j = JSON.parse(encJson), c = j.crypto, t = j.htfq ? 'BÓVEDA HTF · AES-256 + 2FA' : j.htf ? 'BÓVEDA HTF · AES-128-CTR' : 'KEYSTORE V3 · AES-128-CTR';
    if (c.kdf === 'scrypt') return [t, `SCRYPT · N=${c.kdfparams.n.toLocaleString('es-AR')} · R=${c.kdfparams.r} · P=${c.kdfparams.p}`];
    return [t, `PBKDF2-SHA256 · ${c.kdfparams.c.toLocaleString('es-AR')} IT.`];
  } catch { return ['KEYSTORE V3', '']; }
}

// ================= TRON: SHA-256 + Base58Check =================
const SHA_K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
const ror = (x, n) => (x >>> n) | (x << (32 - n));
function sha256(m) {
  const l = m.length, nb = ((l + 9 + 63) >> 6) << 6, p = new Uint8Array(nb); p.set(m); p[l] = 0x80;
  const dv = new DataView(p.buffer); dv.setUint32(nb - 4, (l * 8) >>> 0); dv.setUint32(nb - 8, Math.floor(l * 8 / 4294967296));
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]), W = new Uint32Array(64);
  for (let o = 0; o < nb; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) { const a = W[i - 15], b = W[i - 2]; W[i] = (W[i - 16] + (ror(a, 7) ^ ror(a, 18) ^ (a >>> 3)) + W[i - 7] + (ror(b, 17) ^ ror(b, 19) ^ (b >>> 10))) >>> 0; }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + SHA_K[i] + W[i]) >>> 0;
      const t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  const out = new Uint8Array(32); const ov = new DataView(out.buffer); H.forEach((v, i) => ov.setUint32(i * 4, v)); return out;
}
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function b58(bytes) {
  let n = BigInt('0x' + hex(bytes)), s = '';
  while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  for (const b of bytes) { if (b === 0) s = '1' + s; else break; }
  return s;
}
function tronAddress(evm) {
  const raw = fromHex('41' + evm.slice(2).toLowerCase()), full = new Uint8Array(25);
  full.set(raw); full.set(sha256(sha256(raw)).slice(0, 4), 21);
  return b58(full);
}

// ================= Primitivas de dibujo =================

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function drawQR(ctx, text, ecc, x, y, size, clear = 0) {
  const qr = qrcode(0, ecc); qr.addData(text); qr.make();
  const n = qr.getModuleCount(), m = size / n, cx = x + size / 2, cy = y + size / 2;
  const finder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  ctx.fillStyle = '#0a0a0a';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!qr.isDark(r, c) || finder(r, c)) continue;
    const px = x + c * m, py = y + r * m;
    if (clear && Math.hypot(px + m / 2 - cx, py + m / 2 - cy) < clear) continue;
    if (n > 50) ctx.fillRect(px, py, m + 0.4, m + 0.4);
    else { rr(ctx, px + m * 0.06, py + m * 0.06, m * 0.88, m * 0.88, m * 0.28); ctx.fill(); }
  }
  for (const [r, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    const px = x + c * m, py = y + r * m;
    const rp = (a, b2, c, d, r0) => { ctx.moveTo(a + r0, b2); ctx.arcTo(a + c, b2, a + c, b2 + d, r0); ctx.arcTo(a + c, b2 + d, a, b2 + d, r0); ctx.arcTo(a, b2 + d, a, b2, r0); ctx.arcTo(a, b2, a + c, b2, r0); ctx.closePath(); };
    ctx.fillStyle = '#0a0a0a'; ctx.beginPath(); rp(px, py, 7 * m, 7 * m, 2.2 * m); rp(px + m, py + m, 5 * m, 5 * m, 1.5 * m); ctx.fill('evenodd');
    ctx.fillStyle = '#0a0a0a'; rr(ctx, px + 2 * m, py + 2 * m, 3 * m, 3 * m, m); ctx.fill();
  }
}

// ================= Firma de transacciones (propia, sin librerías) =================
const hmac256 = (key, msg) => {
  if (key.length > 64) key = sha256(key);
  const k = new Uint8Array(64); k.set(key);
  const i = new Uint8Array(64), o = new Uint8Array(64);
  for (let n = 0; n < 64; n++) { i[n] = k[n] ^ 0x36; o[n] = k[n] ^ 0x5c; }
  return sha256(cat(o, sha256(cat(i, msg))));
};
const N_HALF = N >> 1n;
// ECDSA secp256k1 determinista (RFC 6979, HMAC-SHA256), s bajo. Devuelve {r, s, rec} (rec = 0..3)
function ecdsaSign(priv, h32) {
  const d = b2n(priv);
  if (d <= 0n || d >= N) throw new Error('clave fuera de rango');
  const x = big2bytes(d), h = big2bytes(b2n(h32) % N);
  let V = new Uint8Array(32).fill(1), K = new Uint8Array(32);
  K = hmac256(K, cat(V, new Uint8Array([0]), x, h)); V = hmac256(K, V);
  K = hmac256(K, cat(V, new Uint8Array([1]), x, h)); V = hmac256(K, V);
  for (;;) {
    V = hmac256(K, V);
    const k = b2n(V);
    if (k >= 1n && k < N) {
      const R = pmul(k), r = R[0] % N;
      if (r !== 0n) {
        let s = mod(inv(k, N) * (b2n(h32) + r * d), N);
        if (s !== 0n) {
          let rec = Number(R[1] & 1n) | (R[0] >= N ? 2 : 0);
          if (s > N_HALF) { s = N - s; rec ^= 1; }
          zero(x);
          return { r, s, rec };
        }
      }
    }
    K = hmac256(K, cat(V, new Uint8Array([0]))); V = hmac256(K, V);
  }
}
// Ed25519 (RFC 8032): firma con semilla de 32 bytes
function ed25519Sign(seed, msg) {
  const h = sha512(seed), a0 = h.slice(0, 32); a0[0] &= 248; a0[31] &= 127; a0[31] |= 64;
  const a = le2n(a0), A = eenc(emul(a));
  const r = le2n(sha512(cat(h.slice(32), msg))) % EL, R = eenc(emul(r));
  const k = le2n(sha512(cat(R, A, msg))) % EL;
  return cat(R, n2le((r + k * a) % EL, 32));
}
// ---------- utilidades ----------
const be = (n, len) => big2bytes(BigInt(n), len);
const u64le = n => n2le(BigInt(n), 8), u32le = n => n2le(BigInt(n), 4);
function parseUnits(str, dec) { // "12.5" -> 12500000n (exacto, sin flotantes)
  str = String(str).trim().replace(',', '.');
  if (!/^\d*\.?\d*$/.test(str) || str === '' || str === '.') throw new Error('Monto inválido');
  const [i, f = ''] = str.split('.');
  if (f.length > dec) throw new Error('Demasiados decimales (máximo ' + dec + ')');
  return BigInt((i || '0') + f.padEnd(dec, '0'));
}
function fmtUnits(v, dec, maxFrac = 8) {
  const neg = v < 0n; if (neg) v = -v;
  const s = v.toString().padStart(dec + 1, '0'), i = s.slice(0, s.length - dec), f = s.slice(s.length - dec).replace(/0+$/, '');
  const out = f ? i + '.' + (f.length > maxFrac ? f.slice(0, maxFrac) : f) : i;
  return (neg ? '-' : '') + out;
}
function b58decode(s) {
  let n = 0n; for (const ch of s) { const i = B58.indexOf(ch); if (i < 0) throw new Error('Base58 inválido'); n = n * 58n + BigInt(i); }
  let z = 0; for (const ch of s) { if (ch === '1') z++; else break; }
  let h = n.toString(16); if (h.length & 1) h = '0' + h; const b = n === 0n ? new Uint8Array(0) : fromHex(h);
  return cat(new Uint8Array(z), b);
}
function b58checkDecode(s) {
  const b = b58decode(s); if (b.length < 5) throw new Error('Dirección inválida');
  const p = b.slice(0, -4), c = b.slice(-4), h = sha256(sha256(p)).slice(0, 4);
  if (hex(c) !== hex(h)) throw new Error('Checksum inválido');
  return p;
}
// ---------- RLP / EVM ----------
function rlpLen(len, off) { if (len < 56) return new Uint8Array([off + len]); const h = len.toString(16), l = fromHex(h.length & 1 ? '0' + h : h); return cat(new Uint8Array([off + 55 + l.length]), l); }
function rlp(x) {
  if (x instanceof Uint8Array) return (x.length === 1 && x[0] < 0x80) ? x : cat(rlpLen(x.length, 0x80), x);
  const body = cat(...x.map(rlp)); return cat(rlpLen(body.length, 0xc0), body);
}
const rlpInt = n => { n = BigInt(n); if (n === 0n) return new Uint8Array(0); const h = n.toString(16); return fromHex(h.length & 1 ? '0' + h : h); };
const evmAddrBytes = a => { if (!/^0x[0-9a-fA-F]{40}$/.test(a)) throw new Error('Dirección EVM inválida'); return fromHex(a.slice(2)); };
function evmCheckAddr(a) { // si viene con mayúsculas mixtas, debe cumplir EIP-55
  if (!/^0x[0-9a-fA-F]{40}$/.test(a)) return false;
  const body = a.slice(2); if (body === body.toLowerCase() || body === body.toUpperCase()) return true;
  return checksum(body.toLowerCase()) === a;
}
// Transacción legacy con EIP-155. tx: {nonce, gasPrice, gasLimit, to, value, data(Uint8Array), chainId}
function evmSignLegacy(priv, tx) {
  const f = [rlpInt(tx.nonce), rlpInt(tx.gasPrice), rlpInt(tx.gasLimit), evmAddrBytes(tx.to), rlpInt(tx.value), tx.data || new Uint8Array(0)];
  const sig = ecdsaSign(priv, keccak256(rlp([...f, rlpInt(tx.chainId), new Uint8Array(0), new Uint8Array(0)])));
  const v = BigInt(tx.chainId) * 2n + 35n + BigInt(sig.rec & 1);
  const raw = rlp([...f, rlpInt(v), rlpInt(sig.r), rlpInt(sig.s)]);
  return { raw: '0x' + hex(raw), hash: '0x' + hex(keccak256(raw)) };
}
const erc20Data = (to, amount) => cat(fromHex('a9059cbb'), new Uint8Array(12), evmAddrBytes(to), be(amount, 32));
// ---------- TRON (protobuf escrito a mano) ----------
const pbVar = n => { n = BigInt(n); const o = []; while (n > 0x7fn) { o.push(Number(n & 0x7fn) | 0x80); n >>= 7n; } o.push(Number(n)); return new Uint8Array(o); };
const pbKey = (f, t) => pbVar((f << 3) | t);
const pbBytes = (f, b) => cat(pbKey(f, 2), pbVar(b.length), b);
const pbInt = (f, n) => cat(pbKey(f, 0), pbVar(n));
const tronAddrBytes = a => { const p = b58checkDecode(a); if (p.length !== 21 || p[0] !== 0x41) throw new Error('Dirección TRON inválida'); return p; };
function tronRawData(o) { // o: {contractType, paramUrl, paramValue, refBlockBytes, refBlockHash, expiration, timestamp, feeLimit}
  const any = cat(pbBytes(1, utf8(o.paramUrl)), pbBytes(2, o.paramValue));
  const contract = cat(pbInt(1, o.contractType), pbBytes(2, any));
  let r = cat(pbBytes(1, o.refBlockBytes), pbBytes(4, o.refBlockHash), pbInt(8, o.expiration), pbBytes(11, contract), pbInt(14, o.timestamp));
  if (o.feeLimit) r = cat(r, pbInt(18, o.feeLimit));
  return r;
}
function tronTransferParam(from, to, sun) { return cat(pbBytes(1, tronAddrBytes(from)), pbBytes(2, tronAddrBytes(to)), pbInt(3, sun)); }
function tronTrc20Param(from, contract, to, amount) {
  const data = cat(fromHex('a9059cbb'), new Uint8Array(12), tronAddrBytes(to).slice(1), be(amount, 32));
  return cat(pbBytes(1, tronAddrBytes(from)), pbBytes(2, tronAddrBytes(contract)), pbBytes(4, data));
}
function tronSign(priv, rawData) { // → {txid, txHex}
  const id = sha256(rawData), s = ecdsaSign(priv, id), sig = cat(big2bytes(s.r), big2bytes(s.s), new Uint8Array([27 + (s.rec & 1)]));
  return { txid: hex(id), txHex: hex(cat(pbBytes(1, rawData), pbBytes(2, sig))) };
}
// ---------- Bitcoin (P2WPKH, BIP143) ----------
const BECH_CONST = { 0: 1, 1: 0x2bc830a3 };
function bech32Decode(s) {
  const low = s.toLowerCase(); if (low !== s && s.toUpperCase() !== s) throw new Error('Mayúsculas mezcladas');
  const p = low.lastIndexOf('1'); if (p < 1 || p + 7 > low.length) throw new Error('Dirección inválida');
  const hrp = low.slice(0, p), data = [...low.slice(p + 1)].map(c => { const i = BECH.indexOf(c); if (i < 0) throw new Error('Carácter inválido'); return i; });
  const exp = [...hrp].map(c => c.charCodeAt(0) >> 5).concat([0], [...hrp].map(c => c.charCodeAt(0) & 31));
  const pm = bech32Polymod(exp.concat(data));
  const ver = data[0], c = pm === 1 ? 0 : pm === 0x2bc830a3 ? 1 : -1;
  if (c < 0 || (ver === 0 && c !== 0) || (ver > 0 && c !== 1)) throw new Error('Checksum inválido');
  let acc = 0, bits = 0; const out = [];
  for (const v of data.slice(1, -6)) { acc = (acc << 5) | v; bits += 5; while (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); acc &= (1 << bits) - 1; } }
  if (bits >= 5 || acc) throw new Error('Relleno inválido');
  return { hrp, ver, prog: Uint8Array.from(out) };
}
const UTXO = { btc: { hrp: 'bc', p2pkh: 0x00, p2sh: 0x05, name: 'Bitcoin' }, ltc: { hrp: 'ltc', p2pkh: 0x30, p2sh: 0x32, name: 'Litecoin' } };
function btcScript(addr, coin = 'btc') { // dirección → scriptPubKey
  const C = UTXO[coin];
  if (new RegExp('^' + C.hrp + '1', 'i').test(addr)) {
    const d = bech32Decode(addr); if (d.hrp !== C.hrp) throw new Error('No es una dirección de ' + C.name);
    if (d.ver === 0 && (d.prog.length === 20 || d.prog.length === 32)) return cat(new Uint8Array([0, d.prog.length]), d.prog);
    if (d.ver === 1 && d.prog.length === 32) return cat(new Uint8Array([0x51, 32]), d.prog);
    throw new Error('Tipo de dirección no soportado');
  }
  const p = b58checkDecode(addr);
  if (p.length === 21 && p[0] === C.p2pkh) return cat(fromHex('76a914'), p.slice(1), fromHex('88ac'));
  if (p.length === 21 && (p[0] === C.p2sh || (coin === 'ltc' && p[0] === 0x05))) return cat(fromHex('a914'), p.slice(1), fromHex('87'));
  throw new Error('Dirección de ' + C.name + ' inválida');
}
const varint = n => n < 0xfd ? new Uint8Array([n]) : cat(new Uint8Array([0xfd]), n2le(BigInt(n), 2));
const derInt = b => { let i = 0; while (i < b.length - 1 && b[i] === 0) i++; b = b.slice(i); if (b[0] & 0x80) b = cat(new Uint8Array([0]), b); return cat(new Uint8Array([2, b.length]), b); };
const derSig = (r, s) => { const body = cat(derInt(big2bytes(r)), derInt(big2bytes(s))); return cat(new Uint8Array([0x30, body.length]), body); };
const dsha = b => sha256(sha256(b));
// utxos: [{txid, vout, value}] (todas del mismo script P2WPKH propio). outputs: [{script, value}]
function btcSignP2WPKH(priv, utxos, outputs) {
  const pub = pubCompressed(priv), pkh = hash160(pub), version = u32le(2), lock = u32le(0);
  const ins = utxos.map(u => cat(fromHex(u.txid).reverse(), u32le(u.vout)));
  const prevouts = dsha(cat(...ins)), seqs = dsha(cat(...utxos.map(() => fromHex('fdffffff'))));
  const outs = outputs.map(o => cat(u64le(o.value), varint(o.script.length), o.script));
  const hashOutputs = dsha(cat(...outs));
  const scriptCode = cat(fromHex('1976a914'), pkh, fromHex('88ac'));
  const wit = utxos.map((u, i) => {
    const pre = cat(version, prevouts, seqs, ins[i], scriptCode, u64le(u.value), fromHex('fdffffff'), hashOutputs, lock, u32le(1));
    const sg = ecdsaSign(priv, dsha(pre));
    const sig = cat(derSig(sg.r, sg.s), new Uint8Array([1]));
    return cat(new Uint8Array([2]), varint(sig.length), sig, varint(pub.length), pub);
  });
  const txIn = cat(...ins.map(i => cat(i, new Uint8Array([0]), fromHex('fdffffff'))));
  const body = cat(varint(utxos.length), txIn, varint(outs.length), ...outs);
  const raw = cat(version, new Uint8Array([0, 1]), body, ...wit, lock);
  const noWit = cat(version, body, lock);
  return { raw: hex(raw), txid: hex(dsha(noWit).reverse()), vsize: Math.ceil((noWit.length * 3 + raw.length) / 4) };
}
// ---------- Solana ----------
const cu16 = n => n < 0x80 ? new Uint8Array([n]) : new Uint8Array([(n & 0x7f) | 0x80, n >> 7]);
function solTransfer(seed, fromB58, toB58, lamports, blockhashB58) {
  const from = b58decode(fromB58), to = b58decode(toB58), bh = b58decode(blockhashB58);
  if (from.length !== 32 || to.length !== 32 || bh.length !== 32) throw new Error('Dirección o blockhash inválido');
  const sys = new Uint8Array(32);
  const msg = cat(new Uint8Array([1, 0, 1]), cu16(3), from, to, sys, bh, cu16(1), new Uint8Array([2]), cu16(2), new Uint8Array([0, 1]), cu16(12), u32le(2), u64le(lamports));
  const sig = ed25519Sign(seed, msg);
  return { b64: btoa(String.fromCharCode(...cat(cu16(1), sig, msg))), sig: b58(sig) };
}
// ---------- NEAR (borsh) ----------
const borshStr = s => { const b = utf8(s); return cat(u32le(b.length), b); };
function nearTransfer(seed, signerId, pub32, nonce, receiverId, blockHash32, yocto) {
  const tx = cat(borshStr(signerId), new Uint8Array([0]), pub32, u64le(nonce), borshStr(receiverId), blockHash32, u32le(1), new Uint8Array([3]), n2le(BigInt(yocto), 16));
  const sig = ed25519Sign(seed, sha256(tx));
  return { b64: btoa(String.fromCharCode(...cat(tx, new Uint8Array([0]), sig))), hash: b58(sha256(tx)) };
}

const LOGO = {"eth": {"w": 224, "h": 56, "u": "data:image/png;base64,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"}, "tron": {"w": 186, "h": 56, "u": "data:image/png;base64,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"}, "sol": {"w": 298, "h": 56, "u": "data:image/png;base64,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"}, "btc": {"w": 268, "h": 56, "u": "data:image/png;base64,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"}, "xmr": {"w": 213, "h": 56, "u": "data:image/png;base64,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"}, "zec": {"w": 124, "h": 56, "u": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHwAAAA4CAYAAAA/15zEAAAeeUlEQVR42u2dZ5RlV3Xnf3ufG96r0DmpJaSWGqQGoYTIZrAQmGjNIMY2xtgEh/GyZ9nYgz14DM44gBnPDA7jMBhHENhGFsgyMiIMJktCCKRGJKmVuluoOlR11Qv33rP3fLjnlW4X1U1rCP5Sd6276oWb3tnpv/97n1PCN74FwAHrfLYbuAg4H3gMsAvYDEwDko4/BhwC7gc+B3wW2At8qXMdTcdH1rZvyibfwLlZEtxEGOcDLwCeCVyaBIySI2Q4BhgCGA2I4/4115wDPgPcALwnKcBEqSaKwpoCfPuVRDsW+ELgGmCQBOIdi48iEkVCFFFrdzEhmJCbECJITAJsVpw/TEK/IgkcoAfkayL49gm6O9jPBT7UEVADVGl/SHiCozgqjmSOZAZ9E6ZdKBz0OAUBxsBohQJ8AHh25955eh5ZE8u3ZgvJugAeAfx1Rxh1Eo51LVTARLAgeROk1wQpa5UiqhSmkkeVLKpopSKNClHk+PPT9ZqkBJP3fw6c0bF2XRPNt1bYLwLuSQL4GmsWwZPgOsILDpmDuEKj7fH18cJVB11WEpHjBN/1Hg7sS8/Rje1r2zcBtEkCZhML+1Xgl9LnDRmBGMi850IkytjN+wGcjCEbeiydvpkDe87m2O6djLZNM9fPWMg3kTdCeOBBsoOHmbn3QWbv/gqb9h2SHfOVzrS6Ii7BTd1VDYkUOMFh1Kh6Hg0Hfi3tmp6zWhPnNybw0AFmfwq8IlmagmgmASciQdyiYB5kWy+Ozt9pdz7tsf65Zz+O+fPPIk6tIwBTeU1OTRz2yYqcIheGFFSsJ2sWGey9E/3nW9lx7QfZ/dk7s3MWxloghZdkXrGoroaYIp5HY2TgOfAW4Cc6HsXWRPr/J3DtpF5/CXx/AlL5RBEKgYbczUVmy2r4XRey92efz32XnM2QQN44UxF6TcBjTtwwyygoKjWDXAhU2OgIgyqjLz3q6ciSTgPr8X/5HL3fv4rzP/bp3sWHB0VAjzkKxL7gBTDfgNdAH3g78PKkjLIm9IcncOlYdkwg6RUp5maT40XEHXVV14t3+ed/4fl+8/deSna0ZuOxMbkqMcupEFwyuPEO8r37qXWajEWGVpJl08xcuoODjzufbBxYp9BgoEI1pSzmPeY/9CnW/dyf8fi9X5HHjJkxtDGXYeZtFu4J0ffSc/4oUHRSvLXtFAXeSznwbwK/mF73lw8QzB3dUsj4Fc/wD7/6xcxnyo6FeRqpGfQyomaItHBK++s48sOv59Kr9xZ7okQyItGnPdDIK540vuHPfokvHxtytihLVQ8KQWlwqainC4ZMc/Bnfo89f3mDvGB+TJBM3Zo48UBN2nsJY/xa8kL1mmhPHqe776uEgn8/DWamguYIFjJzy/S8zXH4v17Bv/7g01hcmme7RayZoewp5IaGQFEqWXCKfB35P97Iltv29zZJiaMRgrt65JmP9wef9USqZh5UqKNR2xJLlhF8I9Njp2+HKK54Hnfv3ME9n7yVcxaGM6VKiBIagUyVfgjSNA7PAG4BPt9hAde2E8RqOvHvdODND8VwCeIKqu4x6K6tzfybfpDrnnYe8VDNTitpYsN4aowNI+EoyBHD52rswUhTLzCyMeBRqE20Qoi5mPVkcYFmtES1OGA8iGQsokWkl4/Iewc42jvKV4sp8nqOc172fJbe/Iu8defmpcPmUUGiSyYgCjIhYd4MnJaEvZajn4APXynw30pCr4FcAFHxCped/frYW3/Ebt6+hf7BY5TTJeNMkahkoyGHt09Th4AKmApujvZK9tcNZ0OFmLghQqhcoknRZ9Q7jYUgrM/7GMYoxeAFlOkKTqudWEYWDt/Hliuewld7r7V/ePmvVi89tNDrSW5m2aJa1cugGoPtSq79x1fh39e2TgyfxL1n0BYuLFmIKpCJmgat3/Sy5uMvfwz5fuhbwThbYpAXFFYS932Zw+/7IrvIUvVMcBytFnnw2ls594uHODMQ3MTEMzyrp+WSXcM7Ln9cvLcZUuZ9dGw0MWCjJeyi85EXP4+j5TFiscjR0KMY56zrb+SB3/obem/4C3nZMUdcXan74GNLAL2mLeB8NAl9rdCyisAnln49cHlCv0ULyMVzR37sSf6x17yYpcES68sSGfUhHGEu9NmgMzTXXcfcT71HrrQVOFAAzSCKe1bnYlpjqp41ZyMcFuMIUGIYnopvQs6Td42/cvUfcv30gK0aWdI+04Wi1ZBhbwf3veS3ecpV75XvRHqmPlZzo6Oo/wT8h7XcfPUYHhI4uxyRy1A1EQIiiGbuLnLJaRx41XN4YHSUqaqPNOCMiVbStwYLkWEdkGkhFkGsp2Kltn+D5LVLHtUUxQkGSqSRez2GBbMCi5k7hVjIsDIjqoj1ZpH1ynpxCi+YjYFe44gUhKUlzn7zj3PjY3fLfixXRK3zewx4DnBZep2v0a/HC3wS434CVNHgApmEgLvYxsLiT17mn6+h35SUhZPXipjjNs1Gj8QwZOQbmB04UoOOQav010KVu1fBMalDQwzgUQQfq8VGvXKlGYvHWoPX2m9Eo6sOInUxYBwd14iHEUOpqCynjEa+NVD+7A/YzXlvYObBE/8+sfIs8QecYgwP6RztGMHD5eknFG/2MAGjdO53qveXzr3CKVx/clyYWMSjgGeBG+bqAG4mXofH7OCuC89jMFK2mVK4Y9Q4DXiTqiNCphACASVPe4aSIVaglqNeoJ4jFKuPh4GZMpIMMI+GLxpjc8QccUdNUK9pwohRU7Hley/nnsfsar6Cu3bGZvKbnk3bedOcRADdjppJxW9Spp3UEMIpCs06vIA9zG6hyf1O9f7eudfXwyjeOS5OYvfzgBnwGrcMF3cT2ZTjV17CvumcTUMnw3GLmEc8pPENgrhQhow8YIhHcO/gY3vIyKT9yt3xhyyvvZKbR3I3gcBYt88iCGoRaUAzxTAUI4oi45ypWaV65XO45TVfio8aR5lcUtOP25bA21dWgLfJk2UdRu7ZwBOBRwOzPNRudQPw1XSsdTzIate5Erg4ff5u4Ob0XX0CQeeJrp6l7RR6ArAn8SC3p/06YD4RX8OOMl+cuBKjbRP7k1WKR5NjLwS+Jz3r/ETgzwQcd1RckMLdTU/fwFcv30OMI2Y0p64dlxbNqbQ9SypOqCN9DYSIxcYN8Y4rdQHUHcQdLxTJgzOOpitMRFDBzDljnS/8zPO4UY0t3uJ9aawVenDUe0y5EOsDlC+9jMX/flU8eO8D7BDB3ZdN3RMA/dMVFucd3PJo4H+23u04L3BF+rsfeBPwP5KA7ASWvQ34w8QBAJzZCSl6gvNGwA8Avwyct+L7F6a/XwH+K/CuFWTSZalyCXB3KiJVJwDkl3eObTJgK3BJy5oiCkRpK9QXnc3BmWlmmiEujkmGCwiCmKAyJjrgjj5qC4t//HI+mPXo45hMGthqr2KIWI1N5+hiw+Lrr+Hyuw6zUSU4njyA4qbm/WD6w8/hA5ddiB0bMBMyRu4tsxIdUSeLQklkIY6IW7bhl57LHfc+wA4UFxMRVzWJgvMkYAttr9xKi9wDXAuc0xnIu5JFnpYs7zTg94B1nVLsSkttaLt/dgBL6bPLE5exf5VzNJ3zn5JlTrYjwIPp+23pnruBq4AfAt4BlMlTDTp9CEdW8TrdbdI9VANHM9qu0h3tk2gm4ngWZbrCnvRI6rEy5UoUCLktNyeYK4Gaug5tV9pZM/T3XEwUAREkCCKCi5GNc0yFfFPgwZf+CXvuOspGUXGxXCT1QkTNTK0Kz7uAT7/6RSwdWuIMrTmkQi9o+hGGxIDGmiob0Yz6ZNmIeMUlzF/3caEKLqEOnnlGJYaLn4Zx5gqBCzCVLP+cNBhfAn4euDENzJnAT6eBbpKFfBJ4b8diu4P7gvS+SN89ImUKf74inExenwH8ekdo16R77E/HPAL4lRQmAvC/gQ8nhegCMU6hx887ha9SgQsm7qp9enEaZ7bnS4/YysDGSHTEBTFD3VoX6yAG6hF1QSKEY0sU8wPyYwOy+QH5woB83piOc/Ryof7Rq9h1zc16URHExZSoIxp1Gu25NxoevZ0Dv/jj3DZcZEM+ZFGUKXckGuIJuEVDvMFxJCiyOGbmol3sn879KI2Ku+DUgrvhlB13OUHDNfDvgX+XXi8A35dy98Pp/a3AjwDv7Azsi1e4ygnYOzsRVp4EtpheP2+Vcu3k3GcA25Py3A78IHBHuveRhCFeksgjBTammN18o93GmrR8WRkMBxO2zPjS1g0U1LjHZRiGg5g/5KZcEI+oe1shS2BOkPb4xQHVpm3U7/wAs+/8aPaEWJRO3UdFhACimeENW8pR9Zrv5v2nb+d0gX4Y04iQGa2CmXdguBGtAmnIxCi3b8c2TTFPzHAJ7kTa1iphlfg4AameFP2twG3JXU4stkyD+nedHoALOhbc7dy9IoVFAd4IfDy9fhZwbqdO3226PKfjbR5MRNd0J9WaTjH5fUkJD6XPvil5+Old2/f0Wzavw2ZnmLExk/5xcVm2tNbaJ69BaT8Tg+CGWgu0shlYvOGLVL/zXnl8PVYVKiJBXAw8uFjPSqnlh57Pp559KdnwAVTAx336TUVtjjqI27Kl41VLzDlkJvRmpsk2zzKepJsuqYPOhRQP6dT4i4RcJ9Z3fXpdd9KhCQD6LPC2BJpuaTOZ4/L9PAncU/y+mraTF2BDiu0r+Q46/fYV8LikHEsd5YhJ6X4feGza/zg9+4ny+GzFHlbjBBTYdLzDb5VwQ8/HZevnhTTgFlFr8Zzg4NZ+PnktkDcVdVSQBg2CDxR++W+56L4FLXJx1zoIMkDEEFWwkD1xF3tf9RLmhnBmNs+h2qDO6NeGSYQmotERb9BYIUQQIWBobAhTBcxOsdj+fEu2tDy+xQlSokk9fW4VoDOptu0DXgr8R+DHkrvtuvMLge9I7z8GHAA+mIRHSofKjleY/L0B+HL6bl2K4W9MqeEEwY+Tiz8AHEyhYjVX3nSUpe7k51Xnu+OqZdJVFlHczWQmI/gcC3WPDZliLdXSOTKmpFcwUUyAPGdqMGY+qylnlCkK7n/VOzjztgc4LWhmtWVK2wRhEHCLunPjkSO/8/18ZuYwj1hqGOk61osRQ0VDRu6tcN1bEbgYTiDEjNwFlyHjrCDkMwmQZiI27uE6mogunALLtdoWO65bVvDyE+D2wk5zyLvTcbcB/5qs+wm0U64+1SlQaVKcV9G2j21Nn/18AoqfTeDwHxKWIIHM0SqdPDFhgTek111PoklpntBRtOPKoynItCPbGBYj7hmK4hZb1yDeDrpo25bsjmAojg2OcGhqK9vDAgNZx/xbPsamD93E+VnALPqyEjalqY5n40a3+pdfuXTbmbvZMn8vR/KtzHibtLvTEi2x5dBMYztFJQiWPIu64hGkbtAmShuz/WFjGv863/kJlGG6ky8vpHg7Sbn+OQm8TC7/U8dzihTpmMuB3wW+q4MdnpD2/5KA5K8kQBdO8BzbUq5+sq2ZyFqPp+Y8CTywFCWLYALajdfLR06QM208Nwg1IIuM8ll6H7+LwR9dx2OHUYgxSMvZ1KgYGFbKUvi+iwc3v2gPS+Mhm1lHltA/sQVpbUZgCSimezaGRlqMYBGdkDz1kGLFvEbHVxVoFzydrFFiYv1l2rNOOuTJlT86Hfs+4AsdevQdyQ0DfG/K6a1z30mMvi0ByMuS4G/ryKNM2cNH0r3iSgPt4ICFlJsvrdiPdhi6ZZd+6GsYLzLmR3V/1DietayaGSoBd2vxt6QBdUk6IiDTrK8WGQ9yDr3hn+SCuUE+o6GOZh7wxttZR7hU6Hc8xu599Y9wZLifPJvhWL2OrT7kmIRUSQ9gLW2LgifA2PrWVqYaBc8EH43IBgPdBAFkMsdheXCHJ7Hok/Hek0Ean0BZvr/Dhc8li+51uPADyfp2A0/ueIAudz7BFB9J+68l635BYuG2JYz198BTaCeBsGLK1RcSxmhWuPSQfvvLUlNInAj8nq/VbOHoEuWgJuuXLReGt0VIDzw0LyRDzNs4jmGZUPa3UL3+7Wy6ZZ+fnmus3SSYGjgiLtaY6u4ZO/Jz3+035YGdZAw1QmjwRgjBcM+QxvFg7RQks3bwG8ezgMWm/amJ5OHoEuXiUHqJrJfjU1W/Z5XcVTpWtGmVeWoTgDVB2iEJ/voEns5IyNpSbP3R1GXT3ep0Tj8Bv/d17jPbUZaljjcZJpT/IeBvUhw/PRFjL06xeqUXqpLLP5Hi3r9Si798nHG7ONmI/fNaHIz0SqilIaq2Fm0R9YhkI2Is6cc+U9pA7WQFLF33MQbvupULUDUnZsERMQHNHQm6tRebV1/pN529mY3zh2mOBWQQYbDE0AY0+RLN2ClHSvAxNQ1Kg4YIOXhIsbwymjyiUwH/3H307p1vZmBk1JhR4+aTgP7FjmVLEsK+Dqf+pE5OHlZU0S5NadlfA6/teITnJjZsnADVavE1T8L2FKO3pnM3JlD22cTs7VoxrUrTNW9N6WAvff7kk7Sp9Ttl1UmJNe+UbI87+Nb04KUjbiaCmC80Utx+P9OP3sDQjZLAcjOLgRIIcUQVQIKTZwV84asc/D/v5ykDCzlBHDOp1XAJSDPFZhkMXvNcPvWSp2OjJcLGPlVQPAgeA5Y53jOkP8NIc7IG1i1FRgkzqAPW4mPD2yoaGUufvIMzBmNKMGtxhk8GbtBRaO9glnen2BlpJzH8GfBAsvguuHpqp0x5e7qeAM/vKMkfpLw6X8FpW6JmnwjsTEry18ny13cmRT41UbtdMsdW6Tn0kwDLuArdK8eXKh+64F2JEjzbcTPPgjhUNNz4JbIXPIoxwrTYcpnPXZEmkNmIYSloDJQj59CbruW8LxwL61z6hg0VQL3EiI4uSijtwGcPEl93FWd5Q60POV+vAx4UKYCRYuv75Fdewv1nbCE0jkQBcUQM1za2h3FEbMDRj97O+ebL6VuXM78nVZNYYUF/C/xUAl27gb8CXpnGYbL9UEqVqmRBk7Tr/ISuJSnJaxNoWm0bJw9CAmBvo1354u3Ab6Rw8FuJTbuuE9djol+/J92/SF7hm9K1OpeI+V2INQghM6EOcOvdsvXAnB88YxsW29Y0s9Rq0LTpmHjJlOfMv+V9zHxiH7tq6Zm4qxBxMjJmcBYklg0HTXb/1SeK3asrbDhuXkHOmNM3+N6zt7OhrsnaGYztM2gL3LJ+xvBTd1Dcuo9Hpkt2GxoU+EQSRrf2HdKgvyYJ0ZLL/STwfxPVeRHw9GSNvUSxXt1xz7PpHh9O18pXpHCTPP3DCRSvTy75LOBO4I8SBvjOFJ+vTvXzW5KSXJAUpUjPvjfF89DxOHHFChwn2qwTipZncHywnSdCEIltcSzP7cHh1Myt+9iW5zRWI9EIE3bNW4vK6TN15zH619xc7KkpEakRRsmflNQyxKRBqtJDtc4LaEqtY6HRC7V2F7NMG8tys6LAVSVunpZmywam60iI8aG0MDpKBI2E2R7Df/kM5x4Z6AyyDOK7oOx9qwC2CSV6bcqj70/fn5HA1c8k65pMk/7bBMiaxIq9vBMvr1tlLnvsUKRfAj6dhLalUyNfTJWwt3UA2xPTfX463X8qnfeZVFw51GENyw51uuHrCLyXjiuAjVlnYOYwNhvRa1ykchrM/3IvW598IXduXKSK21g3NOrNkaBKNnBiNeLwoXmixZi3GNTUdULRjnCJKVl3gZFHqbJlNZssHeBI5kZuGVEMdwsxigmUGnGJLWBUxZuAVEbY0WD7DmJ/f5PscXB5aM2YiXXfmxSZFQjWOn1v7wZuSqnL0xNrVSSvty9Z1bUdq12fKNSbErq+4etMYHTayRH3JCU73FG+I0nB3pKEf0FHeMdSWndNSsnGnVlB0C6C9Ffpvvs7nsVX3FuSd/iLdO5wQrLvB96D80pwaxt+HSTGu+ZY955b6b/y6dj4MFW5np5lZI0TRZnpKeNSWaoEV3PyZb6jHftGypaIk6otnDtozFw8iNO0CqEtwxPjhC8ZmypoQWFO7Y54ImBUQTNmGuP+N17FzgOLvl3Qxk2yTk9VSOvDHDhBp0qX/NgP/E7aJ9awuCLsTUDRvcBPrpLe+Umo2Ws7SkOn7WkC0j6QdlJxhqRMvqLBsuko3gc7ytxdAsVXKHYA3p/246o4korsoy66k/T91bfwiNsWaHolUhxl3OSEJce8os4jKg3SWMDoUVEet7uXjudtz4qQaJQgbbYsuAeMEqOgoqTxtmGzjsHHA0aRVG9PLJ+P0V5gfP3d2DtuDBdFBCHXDpkUEpr+8xWFjtWYtCYdX3S47sVOgaVYRZh553g5Bbo265xTdJTPOzTrxEVPGDLtnMMKls5XXC/vNFKs1n4VOseWWce93Qj8Y2KQxkDhjojiBxZl6g+uYeMbf8Af6B0lo6LShqZeZHHUg1IIm/NKGxoTmTyY4wh9KtoO1Mxc+0F8jOXmEGXKjdzx6O4RyDSSizN2p99mk8ENiRHNMmJlZAGquQXue/3f86zFWKxTHbvTyDL/1v7Av0sgSE+yMoStsEZWKMiJwFD9MDn65uscs1ov2snu76f4DN0lzuJKlxQ63ZAf7/REBwVKkTh2DS+9JO77by9kfGgOKQUdOcNGMJ1i5nN3cdScJoeAtIv6ADpU5t75Mc67+e7inFpmTOSoumSxMAvP3N3c/KIncF/RZ6f3wI9xtMwo58aMCiU+5Ymc1h8xcMc0YO5k62c49BNv4ax33ZRfGNRiZhrGWeNEn8SSxZTb7l1bIODEkwknlnFLIhJenbQotCvtuBrBr76VXds2xzuvPJ9DVWQzPfreMAojhk/bTakwhWGpkmaAhozee2/CGwyZmhcZ4RLbotKZ2wnPvZje0hDL1tMrGzZGIQ5bvt4Kw0XojTOqhRGD9crdb/w7Lrj201wo4o17zBq8nZ3k1MltvTmRJNnawgAnnx8+ISU+nkp6p9HWLyR4KSY9qQS/465mAw2Hn3oui34UykCZrWfDwiJDb3BTyiYiVUOoIqHMkA/tZd0XDxfrRBrXGATp0SA8amfzwHfsohkP6dUQmiWaaoxLJBApxhXDEdiGjNmNBUd+/V2c/paP6qVjcwdrO2Fas44plt3YSaFYmzl68vnhE255IQ1a6iAQk7RIkuQNRwV/601y4e++m/WDgoUiR8M8g36fjVIyjWEqSJYQXw3RBXUPYuNCo7lEqxRH6ojVYJmQiaINWJaT5xllFsijM5VFlo4Nueu1b+fct39CnjySGUREVpQaJZUCfzKlNGtzw09xBYgJatyXEv0rBB87dXBtxNWEgDQot8/55lvukXzrNHeeuQUvYJ01RIeoupwjyNgZ3n6A3tzhmo15PLah9NHmqWa4UZrhU/cwevwuzCpC7FFSUIRArxF0CEv9nLnbv4D853dw0fWfL89qCN6zkTRMKmLLZEeehH1dx5WvWfcprvGSd6pKvwG8DtFGPctyBKQmiiEiVkfVDWUcXXEJ9175SO47azubCMzUTWqdEUwj9TFhOBbGs8nRWgHjOQ72drB9yxTb6yMcHq5nOleyWWUUIgc+fx9Lb7uJXdfvlQsPjaTQrGcao2Y+ZnR80SBLXSG/njjvei12PzyBawfENSC/jegviIc6IAp1cAxB3IMTUxPjzhkWn/to5r5zD/efsZWwqc90aUyNIjJQNAhSgkskuuFecUymyfKCQmExTNOMRozu+BLD93yaLR/Zx3n3LzHbEFCx2E4YRNqimdWdGZa/Tbv4kJ6oQrS2ndrCfNpp3H9dsvZurvvQ3Ja2R0UKhM09H527gyMX7uToIzdy6IIzYH2ffg51kWOZwaiPLhaE0Yjx/IB6/1Fm79xP78Y72PDFA2z7ak3RtA22JlVbFl2RB09ajV6bqk3dFSPXtm9A4BOLr1O58A9TpajpFNqXl/NCpszNAlSS4+TizfbZMNo0I9bv+VKReZOpa8BlUEk4siAcHkr/yCCbHroGa9P/BqmRfKQCatUyE9jlwOdTzH5bp+V4bamub6JSTBoDLk1p24TtGR2/uK54EDUVidKukOxQOEw79JYX2YXMlb5D2e55z8kLE81NpfCMfDKbfNJf3b3Pv9I273fbrNdWePgWpG9Fp0f6dana493J9KK4iriQt7uqBxUrVK2UYH0JNi1quagRxCRgkolJrq5BXQVXnexiKlJ3XPWRFKvLTtlvTdDfQoHLimUozqWd7rrYmaVUI2EMZQM9Q4IhkmZ4k6xbvP1M0pLZuSl9C5QRtEakQqkJOGH5f6P8Ce303pWZxNr2b5C/n087Yf7OFc143cXz4ynsK8+9i3Yy/mNPwhusbd/Gf3Iz6fJMaTGbaHu9LgeeRtvOs+5hXG8hKc1HaFuN3t+Zy1Um5VkrhPwbCvxk/2pqOgn8sbSNgmfSNtVnK8qCR2iXtbiDdtbF3Rw/cSDroPO17Zuw/T/5BJiAiepWlwAAAABJRU5ErkJggg=="}, "bsc": {"w": 318, "h": 56, "u": "data:image/png;base64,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"}, "op": {"w": 225, "h": 56, "u": "data:image/png;base64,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"}, "pol": {"w": 254, "h": 56, "u": "data:image/png;base64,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"}, "base": {"w": 211, "h": 56, "u": "data:image/png;base64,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"}, "arb": {"w": 220, "h": 56, "u": "data:image/png;base64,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"}, "ton": {"w": 248, "h": 56, "u": "data:image/png;base64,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"}, "near": {"w": 230, "h": 56, "u": "data:image/png;base64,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"}, "usdt": {"w": 260, "h": 56, "u": "data:image/png;base64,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"}, "usdc": {"w": 227, "h": 56, "u": "data:image/png;base64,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"}, "ltc": {"w": 198, "h": 56, "u": "data:image/png;base64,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"}, "xrp": {"w": 197, "h": 56, "u": "data:image/png;base64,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"}, "xlm": {"w": 227, "h": 56, "u": "data:image/png;base64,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"}, "sui": {"w": 108, "h": 56, "u": "data:image/png;base64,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"}, "apt": {"w": 238, "h": 56, "u": "data:image/png;base64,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"}};

// ================= HTF Cartera: configuración =================
const $ = id => document.getElementById(id);
const UIK = 'htf.ui', uiGet = () => { try { return JSON.parse(localStorage.getItem(UIK) || '{}') || {}; } catch { return {}; } };
const uiSet = (k, v) => { try { const o = uiGet(); o[k] = v; localStorage.setItem(UIK, JSON.stringify(o)); } catch { } };
function applyUi() { const o = uiGet(); document.documentElement.dataset.theme = o.theme === 'light' ? 'light' : 'dark'; document.body.classList.toggle('priv', !!o.priv); const b = $('privT'); if (b) { b.title = o.priv ? 'Destapar las wallets' : 'Tapar las wallets (modo privado)'; b.setAttribute('aria-pressed', !!o.priv); } }
applyUi();
if ($('themeT')) $('themeT').onclick = () => { uiSet('theme', uiGet().theme === 'light' ? 'dark' : 'light'); applyUi(); };
if ($('privT')) $('privT').onclick = () => { uiSet('priv', !uiGet().priv); document.querySelectorAll('.ncard.peek').forEach(c => { c.classList.remove('peek'); clearTimeout(c._peek); }); applyUi(); };
if ($('hidBtn')) $('hidBtn').onclick = openHid;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TOK = { // [símbolo, contrato, decimales, nombre] — contratos verificados contra la lista pública de Trust Wallet
  bsc: [["USDT", "0x55d398326f99059fF775485246999027B3197955", 18, "Tether"], ["USDC", "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", 18, "USD Coin"], ["WBNB", "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c", 18, "Wrapped BNB"], ["BTCB", "0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c", 18, "BNB pegged BTCB Token"], ["ETH", "0x2170Ed0880ac9A755fd29B2688956BD959F933F8", 18, "Ethereum"], ["CAKE", "0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82", 18, "PancakeSwap"], ["XRP", "0x1D2F0da169ceB9fC7B3144628dB156f3F6c60dBE", 18, "XRP"], ["DOGE", "0xbA2aE424d960c26247Dd6c32edC70B295c744C43", 8, "Dogecoin"], ["FDUSD", "0xc5f0f7b66764F6ec8C8Dff7BA683102295E16409", 18, "First Digital USD"], ["ZEC", "0x1Ba42e5193dfA8B03D15dd1B86a3113bbBEF8Eeb", 18, "Zcash (Binance-Peg)"], ["ADA", "0x3EE2200Efb3400fAbB9AacF31297cBdD1d435D47", 18, "Cardano"], ["LINK", "0xF8A0BF9cF54Bb92F17374d9e9A321E6a111a51bD", 18, "Chainlink"]],
  eth: [["USDT", "0xdAC17F958D2ee523a2206206994597C13D831ec7", 6, "Tether"], ["USDC", "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", 6, "USD Coin"], ["DAI", "0x6B175474E89094C44Da98b954EedeAC495271d0F", 18, "Dai"], ["WBTC", "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599", 8, "Wrapped Bitcoin"], ["LINK", "0x514910771AF9Ca656af840dff83E8264EcF986CA", 18, "Chainlink"], ["UNI", "0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984", 18, "Uniswap"], ["SHIB", "0x95aD61b0a150d79219dCF64E1E6Cc01f0B64C4cE", 18, "SHIBA INU"], ["PEPE", "0x6982508145454Ce325dDbE47a25d4ec3d2311933", 18, "Pepe"], ["AAVE", "0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9", 18, "Aave"], ["WETH", "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", 18, "WETH"]],
  arb: [["USDT", "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", 6, "Tether"], ["USDC", "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", 6, "USD Coin"], ["ARB", "0x912CE59144191C1204E64559FE8253a0e49E6548", 18, "Arbitrum"], ["WETH", "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1", 18, "Wrapped Ether"], ["DAI", "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1", 18, "Dai Stablecoin"], ["WBTC", "0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f", 8, "Wrapped BTC"], ["LINK", "0xf97f4df75117a78c1A5a0DBb814Af92458539FB4", 18, "Chainlink"]],
  base: [["USDT", "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2", 6, "Tether"], ["USDC", "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", 6, "USD Coin"], ["WETH", "0x4200000000000000000000000000000000000006", 18, "Wrapped Ether"], ["DAI", "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb", 18, "Dai"]],
  op: [["USDT", "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", 6, "Tether"], ["USDC", "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", 6, "USD Coin"], ["OP", "0x4200000000000000000000000000000000000042", 18, "Optimism"], ["WETH", "0x4200000000000000000000000000000000000006", 18, "Wrapped Ether"], ["DAI", "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1", 18, "Dai"]],
  pol: [["USDT", "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", 6, "Tether"], ["USDC", "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", 6, "USD Coin"], ["WETH", "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619", 18, "Wrapped Ether"], ["WPOL", "0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270", 18, "Wrapped POL (ex-MATIC)"], ["DAI", "0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063", 18, "Dai"], ["WBTC", "0x1BFD67037B42Cf73acF2047067bd4F2C47D9BfD6", 8, "(PoS) Wrapped BTC"]]
};
const NET = {
  bsc:  { fam: 'evm', label: 'BNB Smart Chain', short: 'BSC', native: 'BNB', dec: 18, cid: 56, rpc: ['https://bsc-rpc.publicnode.com', 'https://bsc-dataseed.binance.org'], ex: 'https://bscscan.com', reserve: 0n, c: '#F3BA2F' },
  eth:  { fam: 'evm', label: 'Ethereum', short: 'ETH', native: 'ETH', dec: 18, cid: 1, rpc: ['https://ethereum-rpc.publicnode.com', 'https://eth.llamarpc.com'], ex: 'https://etherscan.io', reserve: 0n, c: '#7B93FF' },
  arb:  { fam: 'evm', label: 'Arbitrum One', short: 'ARB', native: 'ETH', dec: 18, cid: 42161, rpc: ['https://arbitrum-one-rpc.publicnode.com', 'https://arb1.arbitrum.io'], ex: 'https://arbiscan.io', reserve: 0n, c: '#3CB4FF' },
  base: { fam: 'evm', label: 'Base', short: 'BASE', native: 'ETH', dec: 18, cid: 8453, rpc: ['https://base-rpc.publicnode.com', 'https://mainnet.base.org'], ex: 'https://basescan.org', reserve: 50000000000000n, c: '#3B7BFF' },
  op:   { fam: 'evm', label: 'Optimism', short: 'OP', native: 'ETH', dec: 18, cid: 10, rpc: ['https://optimism-rpc.publicnode.com', 'https://mainnet.optimism.io'], ex: 'https://optimistic.etherscan.io', reserve: 50000000000000n, c: '#FF4A3D' },
  pol:  { fam: 'evm', label: 'Polygon PoS', short: 'POL', native: 'POL', dec: 18, cid: 137, rpc: ['https://polygon-bor-rpc.publicnode.com', 'https://polygon-rpc.com'], ex: 'https://polygonscan.com', reserve: 0n, c: '#A26BFA' },
  tron: { fam: 'tron', label: 'TRON', short: 'TRX', native: 'TRX', dec: 6, ex: 'https://tronscan.org/#/transaction/', exa: 'https://tronscan.org/#/address/', c: '#F0102E' },
  btc:  { fam: 'btc', label: 'Bitcoin', short: 'BTC', native: 'BTC', dec: 8, ex: 'https://mempool.space/tx/', exa: 'https://mempool.space/address/', c: '#F7A63A' },
  ltc:  { fam: 'ltc', label: 'Litecoin', short: 'LTC', native: 'LTC', dec: 8, ex: 'https://litecoinspace.org/tx/', exa: 'https://litecoinspace.org/address/', c: '#345D9D' },
  xrp:  { fam: 'xrp', label: 'XRP', short: 'XRP', native: 'XRP', dec: 6, exa: 'https://xrpscan.com/account/', c: '#23292F', note: 'Una cuenta XRP nueva se activa con un mínimo de 1 XRP.', noSend: 'El envío desde XRP todavía no está en esta versión: usá Xaman o Ledger con tu clave.' },
  xlm:  { fam: 'xlm', label: 'Stellar', short: 'XLM', native: 'XLM', dec: 7, exa: 'https://stellar.expert/explorer/public/account/', c: '#22303F', note: 'Una cuenta Stellar nueva se activa con un mínimo de 1 XLM.', noSend: 'El envío desde Stellar todavía no está en esta versión: usá Lobstr o Ledger con tu clave.' },
  sol:  { fam: 'sol', label: 'Solana', short: 'SOL', native: 'SOL', dec: 9, ex: 'https://solscan.io/tx/', exa: 'https://solscan.io/account/', c: '#9945FF' },
  near: { fam: 'near', label: 'NEAR', short: 'NEAR', native: 'NEAR', dec: 24, ex: 'https://nearblocks.io/txns/', exa: 'https://nearblocks.io/address/', c: '#00EC97' },
  ton:  { fam: 'ton', label: 'TON', short: 'TON', native: 'TON', dec: 9, exa: 'https://tonviewer.com/', c: '#2AA7F5', noSend: 'El envío desde TON todavía no está en esta versión: usá Tonkeeper con tu frase o clave.' },
  sui:  { fam: 'sui', label: 'Sui', short: 'SUI', native: 'SUI', dec: 9, ex: 'https://suiscan.xyz/mainnet/tx/', exa: 'https://suiscan.xyz/mainnet/account/', c: '#4DA2FF', noSend: 'El envío desde Sui todavía no está en esta versión: usá Slush/Sui Wallet importando tu clave «suiprivkey…» (en el generador, «Ver clave de esta red»).' },
  apt:  { fam: 'apt', label: 'Aptos', short: 'APT', native: 'APT', dec: 8, exa: 'https://explorer.aptoslabs.com/account/', c: '#111111', note: 'Una cuenta Aptos nueva se crea sola al recibir el primer depósito.', noSend: 'El envío desde Aptos todavía no está en esta versión: usá Petra importando tu clave privada (en el generador, «Ver clave de esta red»).' },
  zec:  { fam: 'zec', label: 'Zcash (transparente)', short: 'ZEC', native: 'ZEC', dec: 8, exa: 'https://blockchair.com/zcash/address/', c: '#F4B728', note: 'Dirección transparente t1…: recibe desde cualquier exchange. Para enviar, importá la clave WIF en Zashi o YWallet.', noSend: 'El envío desde Zcash todavía no está en esta versión. Forma segura de enviar: en el generador «Ver clave de esta red» → importá la clave WIF (transparente) en Zashi o YWallet, que también te dejan blindar (ocultar) los fondos.' },
  xmr:  { fam: 'xmr', label: 'Monero', short: 'XMR', native: 'XMR', dec: 12, c: '#FF6600', noSend: 'Para enviar Monero: abrí Feather con tu frase Monero de 25 palabras (generador → Monero → «Ver clave de esta red»). Feather firma con anillos y pruebas de Monero; esta cartera no lo hace.', noBal: true }
};
for (const [id, c] of Object.entries(NET)) {
  if (c.fam === 'evm') { c.ex = c.ex + '/tx/'; c.exa = c.ex.replace('/tx/', '/address/'); }
}
const TRON_USDT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
const tronTok = c => TRON_TOK.find(x => x[1] === c);
const TRON_TOK = [["USDT", "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t", 6, "Tether"], ["USDC", "TEkxiTehnzSmSe2XqrBj4w32RUN966rdz8", 6, "USD Coin"], ["USDD", "TXDk8mbtRbXeYuMNS83CfKPaYYT8XWv9Hz", 18, "Decentralized USD"], ["BTT", "TAFjULxiVgT4qWk6UZwjqwZXTSaGaqnVp4", 18, "BitTorrent"], ["JST", "TCFLL5dx5ZJdKnWuesXxi1VPwjLVmWZZy9", 18, "JUST"], ["SUN", "TSSMHYeV2uE9qYH95DqyoCuNCzEL1NvU3S", 18, "Sun"], ["WIN", "TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7", 6, "WINkLink"]];
const SOL_TOK = [["USDC", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", 6, "USD Coin"], ["USDT", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", 6, "Tether"], ["JUP", "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", 6, "Jupiter"], ["BONK", "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", 5, "Bonk"], ["WIF", "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", 6, "dogwifhat"], ["RAY", "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R", 6, "Raydium"], ["PYTH", "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3", 6, "Pyth Network"], ["JitoSOL", "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn", 9, "Jito Staked SOL"], ["mSOL", "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So", 9, "Marinade staked"], ["RENDER", "rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof", 8, "Render"]];
const NEAR_TOK = [["USDT", "usdt.tether-token.near", 6, "Tether"], ["USDC", "17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1", 6, "USD Coin"], ["wNEAR", "wrap.near", 24, "Wrapped NEAR"], ["REF", "token.v2.ref-finance.near", 18, "Ref Finance"], ["ZEC", "zec.omft.near", 8, "Zcash (puente NEAR Intents)"]];
const SUI_TOK = [['USDT', '0x375f70cf2ae4c00bf37117d0c85a2c71545e6ee05c4a5c7d282cd66a4504b068::usdt::USDT', 6, 'Tether']];
const APT_TOK = [['USDT', '0x357b0b74bc833e95a115ad22604854d6b0fca151cecd94111770e5d6ffc9dc2b', 6, 'Tether']];
const TON_TOK = [['USDT', 'EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs', 6, 'Tether']];
const SPL_PROG = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const API = {
  tron: 'https://api.trongrid.io', btc: 'https://mempool.space/api', ton: 'https://toncenter.com/api/v2', ltc: 'https://litecoinspace.org/api', xrp: ['https://s1.ripple.com:51234', 'https://xrplcluster.com'], xlm: 'https://horizon.stellar.org', sui: ['https://fullnode.mainnet.sui.io'], apt: 'https://fullnode.mainnet.aptoslabs.com/v1', zec: 'https://api.blockchair.com/zcash', tonv3: 'https://toncenter.com/api/v3',
  sol: ['https://solana-rpc.publicnode.com', 'https://api.mainnet-beta.solana.com'], near: ['https://free.rpc.fastnear.com', 'https://rpc.mainnet.near.org']
};
const TOKENS_OF = id => (NET[id].fam === 'evm' ? TOK[id] : id === 'tron' ? TRON_TOK : id === 'sol' ? SOL_TOK : id === 'near' ? NEAR_TOK : id === 'sui' ? SUI_TOK : id === 'apt' ? APT_TOK : id === 'ton' ? TON_TOK : []).map(([s, a, d, n]) => ({ s, a, d, n }));

// ================= Red =================
async function jf(url, opt = {}, ms = 15000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { ...opt, signal: c.signal, referrerPolicy: 'no-referrer', credentials: 'omit', cache: 'no-store' });
    const tx = await r.text(); if (tx.length > 4000000) throw new Error('Respuesta demasiado grande del servidor. Se descartó.');
    if (!r.ok) throw new Error('HTTP ' + r.status + (tx ? ' · ' + tx.slice(0, 160) : ''));
    try { return JSON.parse(tx); } catch { return tx; }
  } catch (e) { throw new Error(e.name === 'AbortError' ? 'Tiempo agotado' : /Failed to fetch|NetworkError|Load failed/i.test(e.message) ? 'Sin conexión con el servidor (¿sin internet o bloqueado?)' : e.message); }
  finally { clearTimeout(t); }
}
const postJson = (u, body) => jf(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
async function rpc(urls, method, params) {
  let err;
  for (const u of [].concat(urls)) {
    try {
      const r = await postJson(u, { jsonrpc: '2.0', id: 1, method, params });
      if (r && r.error) { const e = new Error((r.error.message || '') + (r.error.data ? ' ' + (typeof r.error.data === 'string' ? r.error.data : JSON.stringify(r.error.data)) : '')); e.rpc = true; throw e; }
      return r.result;
    } catch (e) { err = e; if (e.rpc) throw e; }
  }
  throw err;
}
const hx0 = v => BigInt(v || '0x0');
const tokChip = sym => { const k = sym.toLowerCase(); if (LOGO[k]) return lgImg(k, 's'); let h = 0; for (const c of sym) h = (h * 31 + c.charCodeAt(0)) % 360; return '<span class="tc" style="background:hsl(' + h + ',45%,42%)">' + esc(sym.slice(0, 2).toUpperCase()) + '</span>'; };

// ================= Estado =================
const lgImg = (k, cls = '') => LOGO[k] ? '<span class="lgc ' + cls + '"><img alt="' + esc(k) + '" src="' + LOGO[k].u + '" width="' + Math.round(LOGO[k].w * (cls === 's' ? 14 : 22) / 56) + '" height="' + (cls === 's' ? 14 : 22) + '"></span>' : (NET[k] && !cls ? '<span class="lgc lgt"><b>' + esc(NET[k].label) + '</b></span>' : '');
const S = { all: [], acct: 0, gen: 0, src: null, offline: false, addrs: null, watch: false, bal: {}, hasPass: false, last: Date.now(), hiddenAt: 0 };
const addr = id => S.addrs ? S.addrs[NET[id].fam] : null;
const shown = id => !!addr(id);
function wipeAll(msg) {
  S.gen++; S.src = null; S.addrs = null; S.all = []; S.acct = 0; S.bal = {}; S.watch = false;
  closeModal(); $('cards').textContent = ''; $('app').classList.add('hidden'); $('unlock').classList.remove('hidden'); $('mode').textContent = 'BLOQUEADA'; $('mode').className = 'pill lock'; $('tmr').classList.add('hidden');
  for (const i of ['vPw', 'vPp', 'vTxt', 'wMn', 'wPp']) $(i).value = '';
  if (msg) { $('uOut').className = 'status'; $('uOut').textContent = msg; }
}

// ================= Saldos =================
async function balEvm(id) {
  const C = NET[id], a = addr(id), toks = TOKENS_OF(id), pad = a.slice(2).toLowerCase().padStart(64, '0');
  const calls = [{ jsonrpc: '2.0', id: 0, method: 'eth_getBalance', params: [a, 'latest'] }, ...toks.map((t, i) => ({ jsonrpc: '2.0', id: i + 1, method: 'eth_call', params: [{ to: t.a, data: '0x70a08231' + pad }, 'latest'] }))];
  let err;
  for (const u of C.rpc) {
    try {
      const r = []; for (let i = 0; i < calls.length; i += 6) { const x = await postJson(u, calls.slice(i, i + 6)); if (!Array.isArray(x)) throw new Error('Respuesta inesperada'); r.push(...x); } // lotes chicos: algunos servidores limitan el tamaño
      const g = i => { const x = r.find(y => y.id === i); if (!x || x.error) throw new Error(x && x.error ? x.error.message : 'sin respuesta'); return hx0(x.result); };
      const tokens = {}; toks.forEach((t, i) => { tokens[t.s] = g(i + 1); });
      return { native: g(0), tokens };
    } catch (e) { err = e; }
  }
  throw err;
}
async function balTron() {
  const a = addr('tron'), r = await jf(API.tron + '/v1/accounts/' + a), tokens = {}; TRON_TOK.forEach(t => tokens[t[0]] = 0n);
  const d = r && r.data && r.data[0]; if (!d) return { native: 0n, tokens };
  for (const m of d.trc20 || []) for (const t of TRON_TOK) if (m[t[1]] !== undefined) tokens[t[0]] = BigInt(m[t[1]]);
  return { native: BigInt(d.balance || 0), tokens };
}
async function balXrp() {
  const a = addr('xrp'); let r;
  for (const u of API.xrp) { try { r = await postJson(u, { method: 'account_info', params: [{ account: a, ledger_index: 'validated' }] }); break; } catch (e) { if (u === API.xrp[API.xrp.length - 1]) throw e; } }
  r = r && r.result; if (!r) throw new Error('Respuesta inválida del servidor XRP');
  if (r.error === 'actNotFound') return { native: 0n, tokens: {}, note: 'Cuenta sin activar (necesita 1 XRP)' };
  if (r.error) throw new Error(r.error_message || r.error);
  return { native: BigInt(r.account_data.Balance), tokens: {} };
}
async function balXlm() {
  const a = addr('xlm'); let r;
  try { r = await jf(API.xlm + '/accounts/' + a); } catch (e) { if (/HTTP 404/.test(e.message)) return { native: 0n, tokens: {}, note: 'Cuenta sin activar (necesita 1 XLM)' }; throw e; }
  const n = (r.balances || []).find(x => x.asset_type === 'native'); return { native: n ? parseUnits(n.balance, 7) : 0n, tokens: {} };
}
async function balBtc(id = 'btc') {
  const r = await jf(API[id] + '/address/' + addr(id)), c = r.chain_stats, m = r.mempool_stats;
  return { native: BigInt(c.funded_txo_sum) - BigInt(c.spent_txo_sum), pending: BigInt(m.funded_txo_sum) - BigInt(m.spent_txo_sum), tokens: {} };
}
async function balSol() {
  const a = addr('sol'), native = BigInt(((await rpc(API.sol, 'getBalance', [a, { commitment: 'confirmed' }])).value)), tokens = {};
  try {
    const r = await rpc(API.sol, 'getTokenAccountsByOwner', [a, { programId: SPL_PROG }, { encoding: 'jsonParsed', commitment: 'confirmed' }]), by = {};
    for (const v of r.value) { const i = v.account.data.parsed.info; by[i.mint] = (by[i.mint] || 0n) + BigInt(i.tokenAmount.amount); }
    for (const t of SOL_TOK) tokens[t[0]] = by[t[1]] || 0n;
  } catch { for (const t of SOL_TOK) tokens[t[0]] = null; }
  return { native, tokens };
}
async function balNear() {
  try {
    const r = await rpc(API.near, 'query', { request_type: 'view_account', finality: 'final', account_id: addr('near') });
    const tokens = {}; const acc = addr('near');
    await Promise.all(NEAR_TOK.map(async t => { try { const x = await rpc(API.near, 'query', { request_type: 'call_function', finality: 'final', account_id: t[1], method_name: 'ft_balance_of', args_base64: btoa(JSON.stringify({ account_id: acc })) }); tokens[t[0]] = BigInt(JSON.parse(new TextDecoder().decode(Uint8Array.from(x.result)))); } catch { tokens[t[0]] = null; } }));
    return { native: BigInt(r.amount), storage: BigInt(r.storage_usage) * 10n ** 19n, tokens };
  } catch (e) { if (/does not exist|UNKNOWN_ACCOUNT/i.test(e.message)) return { native: 0n, tokens: {} }; throw e; }
}
async function balTon() {
  const r = await jf(API.ton + '/getAddressBalance?address=' + encodeURIComponent(addr('ton')));
  if (!r.ok) throw new Error('Respuesta inválida'); const tokens = {};
  for (const t of TON_TOK) { try { const j = await jf(API.tonv3 + '/jetton/wallets?owner_address=' + encodeURIComponent(addr('ton')) + '&jetton_address=' + encodeURIComponent(t[1]) + '&limit=1'); const w = j && j.jetton_wallets && j.jetton_wallets[0]; tokens[t[0]] = w ? BigInt(w.balance) : 0n; } catch { tokens[t[0]] = null; } }
  return { native: BigInt(r.result), tokens };
}
async function balSui() {
  const a = addr('sui'), g = async t => BigInt((await rpc(API.sui, 'suix_getBalance', [a, t])).totalBalance || 0), tokens = {};
  const native = await g('0x2::sui::SUI'); for (const t of SUI_TOK) { try { tokens[t[0]] = await g(t[1]); } catch { tokens[t[0]] = null; } }
  return { native, tokens };
}
async function balApt() {
  const a = addr('apt'), view = async (f, ty, args) => { const r = await postJson(API.apt + '/view', { function: f, type_arguments: ty, arguments: args }); if (!Array.isArray(r)) throw new Error((r && r.message) || 'Respuesta inválida'); return BigInt(r[0] || 0); };
  let native; try { native = await view('0x1::coin::balance', ['0x1::aptos_coin::AptosCoin'], [a]); } catch (e) { if (/not.?found|does not exist|RESOURCE/i.test(e.message)) native = 0n; else throw e; }
  const tokens = {}; for (const t of APT_TOK) { try { tokens[t[0]] = await view('0x1::primary_fungible_store::balance', ['0x1::fungible_asset::Metadata'], [a, t[1]]); } catch { tokens[t[0]] = null; } }
  return { native, tokens };
}
async function balZec() {
  const a = addr('zec'); let r;
  try { r = await jf(API.zec + '/dashboards/address/' + a); }
  catch (e) { if (/HTTP (402|429|430|435)/.test(e.message)) throw new Error('Blockchair (explorador de Zcash) limitó las consultas gratuitas. Probá en unos minutos o mirá el saldo con «Explorador».'); throw e; }
  const d = r && r.data && r.data[a];
  if (!d || !d.address || !Number.isFinite(Number(d.address.balance))) throw new Error('Respuesta inválida del explorador de Zcash');
  return { native: BigInt(Math.round(Number(d.address.balance || 0))), tokens: {} };
}
async function loadBal(id) {
  const f = NET[id].fam, gen = S.gen; S.bal[id] = { loading: true }; renderCard(id);
  try {
    const b = f === 'evm' ? await balEvm(id) : f === 'tron' ? await balTron() : f === 'btc' || f === 'ltc' ? await balBtc(id) : f === 'xrp' ? await balXrp() : f === 'xlm' ? await balXlm() : f === 'sol' ? await balSol() : f === 'near' ? await balNear() : f === 'ton' ? await balTon() : f === 'sui' ? await balSui() : f === 'apt' ? await balApt() : await balZec();
    if (gen !== S.gen) return; S.bal[id] = { ...b, at: new Date() };
  } catch (e) { if (gen !== S.gen) return; S.bal[id] = { err: e.message }; }
  if (S.addrs) renderCard(id);
}
// Redes ocultas por el usuario (solo se guarda la lista de redes, nada secreto)
const HK = 'htf.cartera.ocultas';
const hidGet = () => { try { const a = JSON.parse(localStorage.getItem(HK) || '[]'); return new Set(Array.isArray(a) ? a.filter(x => typeof x === 'string' && Object.prototype.hasOwnProperty.call(NET, x)) : []); } catch { return new Set(); } };
const hidSave = h => { try { localStorage.setItem(HK, JSON.stringify([...h])); } catch { } };
const refreshAll = () => { const h = hidGet(); return Promise.all(Object.keys(NET).filter(i => shown(i) && !NET[i].noBal && !h.has(i)).map(loadBal)); };
function renderHid() { const n = [...hidGet()].filter(shown).length, b = $('hidBtn'); b.textContent = 'Redes ocultas (' + n + ')'; b.classList.toggle('hidden', !n); }
function openHid() {
  const h = hidGet(), ids = [...h].filter(shown);
  const n = el('<div class="send"><div class="mini">Estas redes no se muestran en la lista. Sus fondos siguen ahí; solo están ocultas en esta pantalla.</div><div class="hl"></div><div class="row" style="margin-top:12px"><button class="primary ha" type="button">Mostrar todas</button></div></div>');
  const list = n.querySelector('.hl');
  for (const id of ids) { const r = el('<div class="kv"><span>' + lgImg(id) + ' ' + esc(NET[id].label) + '</span><button type="button">Mostrar</button></div>').firstChild; r.querySelector('button').onclick = () => { const x = hidGet(); x.delete(id); hidSave(x); closeModal(); buildCards(); refreshAll(); }; list.appendChild(r); }
  n.querySelector('.ha').onclick = () => { hidSave(new Set()); closeModal(); buildCards(); refreshAll(); };
  openModal('Redes ocultas', n);
}

// ================= Interfaz: tarjetas =================
const grp = (a, k = 4) => (a.length < 26 || a.includes('.')) ? a : a.length > 48 ? a.replace(new RegExp('(.{' + 24 + '})', 'g'), '$1 ').trim() : a.replace(new RegExp('(.{' + k + '})', 'g'), '$1 ').trim();
function balHtml(id) {
  const C = NET[id], b = S.bal[id];
  if (C.noBal) return '<div class="mini">Monero oculta los saldos. Para verlos exactos tocá <b>Solo-vista</b>: te arma la ficha para Feather (ve todo, no puede mover fondos).</div>';
  if (!b || b.loading) return '<div class="bal dim">Consultando…</div>';
  if (b.err) return '<div class="bal err">No se pudo leer: ' + esc(b.err.slice(0, 120)) + '</div>';
  let h = '<div class="bal"><b>' + esc(fmtUnits(b.native, C.dec, 8)) + '</b> ' + C.native + '</div>';
  if (b.note) h += '<div class="mini">' + esc(b.note) + '</div>';
  if (b.pending) h += '<div class="mini">Pendiente: ' + esc(fmtUnits(b.pending, C.dec)) + ' ' + C.native + '</div>';
  const all = TOKENS_OF(id), row = t => { const v = b.tokens[t.s]; return '<div class="bal tk">' + tokChip(t.s) + '<b>' + (v === null || v === undefined ? '—' : esc(fmtUnits(v, t.d, 6))) + '</b> ' + esc(t.s) + ' <span class="tn">· ' + esc(t.n) + '</span></div>'; };
  const main = all.filter(t => t.s === 'USDT' || t.s === 'USDC' || (b.tokens[t.s] && b.tokens[t.s] > 0n)); // otros tokens: solo si tenés saldo
  h += main.map(row).join('');
  return h;
}
function renderCard(id) {
  const el = document.querySelector('[data-card="' + id + '"]'); if (!el) return;
  el.querySelector('.bals').innerHTML = balHtml(id);
  const b = S.bal[id], done = b && !b.loading && !b.err, has = !!(done && ((b.native || 0n) > 0n || (b.pending || 0n) > 0n || Object.values(b.tokens || {}).some(v => v && v > 0n)));
  el.classList.toggle('has', has); el.classList.toggle('hidden', $('onlyBal').checked && done && !has);
}
function buildCards() {
  const g = $('cards'); g.textContent = ''; const hid = hidGet(); renderHid();
  for (const [id, C] of Object.entries(NET)) {
    if (!shown(id) || hid.has(id)) continue;
    const a = addr(id), d = document.createElement('div'); d.className = 'ncard'; d.dataset.card = id; d.style.setProperty('--nc', C.c);
    d.innerHTML = '<div class="nh">' + lgImg(id) + '<div class="nn"><b>' + esc(C.label) + '</b><span class="tag">' + C.short + '</span><button class="nx" type="button" title="Ocultar esta red de la lista" aria-label="Ocultar ' + esc(C.label) + '">✕</button></div></div>' +
      '<div class="nb"><div class="cov"><button type="button" class="covb">🔒 Tapada · tocá para destapar</button></div><div class="bals"></div><div class="ad" title="' + esc(a) + '">' + esc(a.length > 66 ? a.slice(0, 26) + '…' + a.slice(-20) : a) + '</div></div>' +
      '<div class="row"><button data-a="recv">Recibir</button><button data-a="send"' + (S.watch ? ' disabled title="Modo solo ver"' : '') + '>Enviar</button><button data-a="copy">Copiar</button>' + (C.exa ? '<button data-copy="' + esc(C.exa + a) + '" title="Copia el enlace del explorador para pegarlo en tu navegador">Explorador ↗</button>' : '') + '</div>';
    if (id === 'xmr') { const bx = document.createElement('button'); bx.textContent = 'Solo-vista (Feather)'; bx.style.gridColumn = '1 / -1'; bx.onclick = openXmrView; if (S.watch || !S.src) bx.disabled = true; d.querySelector('.row').appendChild(bx); }
    d.querySelector('.nx').onclick = () => {
      if (d.classList.contains('has') && !confirm('«' + C.label + '» tiene saldo. ¿Ocultarla igual? Los fondos no se tocan; podés volver a mostrarla con «Redes ocultas».')) return;
      const h = hidGet(); h.add(id); hidSave(h); d.remove(); renderHid();
    };
    d.querySelector('.covb').onclick = () => { d.classList.add('peek'); clearTimeout(d._peek); d._peek = setTimeout(() => d.classList.remove('peek'), 30000); };
    d.querySelector('[data-a=recv]').onclick = () => openRecv(id);
    d.querySelector('[data-a=send]').onclick = () => openSend(id);
    d.querySelector('[data-a=copy]').onclick = async e => { try { await navigator.clipboard.writeText(a); e.target.textContent = 'Copiada ✓'; } catch { e.target.textContent = 'No se pudo'; } setTimeout(() => e.target.textContent = 'Copiar', 1400); };
    g.appendChild(d); renderCard(id);
  }
}

// ================= Modal =================
function closeModal() { if (typeof qrHalt === 'function') qrHalt(); $('modal').classList.add('hidden'); $('mBody').textContent = ''; }
function openModal(title, node, lg) { $('mTitle').innerHTML = (lg ? lgImg(lg) + ' ' : '') + esc(title); $('mBody').textContent = ''; $('mBody').appendChild(node); $('modal').classList.remove('hidden'); }
$('mClose').onclick = closeModal;
$('modal').onclick = e => { if (e.target === $('modal')) closeModal(); };
const el = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d; };

function openRecv(id) {
  const C = NET[id], a = addr(id), toks = TOKENS_OF(id).map(t => t.s);
  const n = el('<div class="recv"><canvas id="qr" width="560" height="560"></canvas><div class="addr">' + esc(grp(a, a.startsWith('0x') ? 6 : 4)) + '</div><div class="row"><button id="rc">Copiar dirección</button></div>' +
    '<div class="mini" id="rh"></div><div class="status">Recibís <b>' + C.native + '</b>' + (toks.length ? ' y tokens <b>' + toks.join(', ') + '</b>' : '') + ' por la red <b>' + esc(C.label) + '</b>. Enviar por otra red puede perder los fondos.</div></div>');
  openModal('Recibir · ' + C.label, n);
  const cv = n.querySelector('#qr'), x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 560, 560); drawQR(x, a, 'M', 30, 30, 500, 0);
  n.querySelector('#rc').onclick = async () => { try { await navigator.clipboard.writeText(a); n.querySelector('#rh').textContent = 'Copiada. Al pegarla, verificá que empiece con ' + a.slice(0, 6) + ' y termine con ' + a.slice(-5) + '.'; } catch { n.querySelector('#rh').textContent = 'No se pudo copiar.'; } };
}


// ================= Secreto: SIEMPRE se pide de nuevo =================
// La sesión solo guarda direcciones y el texto CIFRADO de la bóveda. Nunca claves.
const wipeK = K => { if (K) { if (K.seed) zero(K.seed); if (K.raw) zero(K.raw); } };
const accountsOf = (seed, n, first) => { n = Math.min(MAXACC, Math.max(1, parseInt(n) || 1)); const l = [first || addressesFromSeed(seed, 0)]; for (let i = 1; i < n; i++) l.push(addressesFromSeed(seed, i)); return l; };
function vaultInfo(text) { // lee SOLO datos públicos del archivo de la bóveda (nada secreto)
  let j; try { j = JSON.parse(text); } catch { return null; }
  if (!j || typeof j !== 'object' || !(j.crypto || j.Crypto)) return null;
  const h = j.htf && typeof j.htf === 'object' ? j.htf : null;
  return { view: j.htfview && typeof j.htfview === 'object' ? j.htfview : null, address: String(j.address || '').toLowerCase().replace(/^0x/, ''), seed: !!h, pp: !!(h && h.pp), k2: !!(j.htfq && j.htfq.k2), n: h ? Math.min(MAXACC, Math.max(1, h.accts | 0 || 1)) : 1 };
}
const readFileText = async (f, max = 400000) => { if (!f) return null; if (f.size > max) throw new Error('Ese archivo es demasiado grande para ser lo que se pide.'); return f.text(); };
function checkShown(K) { // compara lo que ves en pantalla con lo que sale de tu frase
  if (!S.all || !S.all.length || S.watch || !K || !K.all) return 0;
  const n = Math.min(S.all.length, K.all.length);
  for (let i = 0; i < n; i++) for (const k of Object.keys(S.all[i])) if (K.all[i][k] !== undefined && String(S.all[i][k]) !== String(K.all[i][k]))
    { const e = new Error('⚠ ALERTA: la dirección ' + k.toUpperCase() + ' de la cuenta ' + (i + 1) + ' que muestra la cartera NO sale de tu frase. Tu archivo de bóveda fue alterado. No recibas fondos en las direcciones mostradas; cerrá la sesión y usá tu respaldo original.'); e.alarm = true; throw e; }
  return n;
}
async function openSecret(o) {
  if (o.words != null) {
    const seed = await mnemonicToSeed(entropyToMnemonic(mnemonicToEntropy(o.words.trim().toLowerCase().replace(/\s+/g, ' '))), crypto.subtle, o.pp || '');
    const all = accountsOf(seed, o.n); return { seed, addrs: all[0], all };
  }
  const r = await vaultDecrypt(o.text, o.pw, o.llave || '');
  if (r.vault) {
    if (r.pp && !o.pp) throw new Error('Esta bóveda usa frase extra (palabra 25). Escribila abajo.');
    const seed = await mnemonicToSeed(entropyToMnemonic(r.bytes), crypto.subtle, o.pp || ''); zero(r.bytes);
    const a = addressesFromSeed(seed);
    if (a.evm.slice(2).toLowerCase() !== r.address) { zero(seed); throw new Error(r.pp || o.pp ? 'La frase extra no es la correcta.' : 'La bóveda no coincide con su dirección.'); }
    return { seed, addrs: a, all: accountsOf(seed, o.n, a) };
  }
  const evm = r.wallet.address; const a = { evm, tron: tronAddress(evm) }; return { raw: r.bytes, addrs: a, all: [a] };
}
function privFor(K, fam, from) { // busca (cuentas 1–10) la clave que corresponde a la dirección de origen
  const same = x => fam === 'evm' ? String(x).toLowerCase() === String(from).toLowerCase() : x === from;
  const bad = () => new Error('Esta bóveda/frase NO corresponde a la dirección de origen de la transacción (' + String(from).slice(0, 8) + '…). No se firmó nada.');
  if (K.raw) { if (!K.addrs[fam]) throw new Error('Esta clave suelta solo sirve para EVM y TRON.'); if (!same(K.addrs[fam])) throw bad(); return Uint8Array.from(K.raw); }
  for (let i = 0; i < MAXACC; i++) {
    let k; try { k = privAt(K.seed, fam, i); } catch (e) { if (i === 0) throw e; break; }
    if (same(addrFromPriv(fam, k))) return k; zero(k);
  }
  throw bad();
}
// Formulario de contraseña dentro de un contenedor. src = {text} (bóveda abierta, cifrada) o null (se elige un archivo; pre = texto de la bóveda recordada).
function secretForm(host, src, pre) {
  host.innerHTML = '<div class="secret"><div class="mini xh"></div>' +
    (src ? '' : '<div class="xp"><label class="l">Abrí tu bóveda (htf-boveda-….json)</label><input type="file" class="xf" accept=".json,application/json,text/plain"><details class="paste"><summary>¿No tenés el archivo? Pegá el texto</summary><textarea class="xt" autocomplete="off" spellcheck="false" placeholder=\'{"version":3,…}\'></textarea></details></div>') +
    '<div class="status xi"></div><label class="l xl"></label><input type="password" class="xpw" autocomplete="off" spellcheck="false">' +
    '<div class="xppb hidden"><label class="l">Frase extra (palabra 25) — esta bóveda la usa</label><input type="password" class="xpp" autocomplete="off" spellcheck="false"></div>' +
    '<div class="xkb hidden"><label class="l">🔑 Llave de firma (2FA) — abrí htf-llave-firma-….txt</label><input type="file" class="xkf" accept=".txt,text/plain"><details class="paste"><summary>¿La tenés en papel? Escribí el código</summary><input type="password" class="xk" autocomplete="off" spellcheck="false" placeholder="htf2fa1…"></details><div class="mini xks"></div></div></div>';
  const q = s2 => host.querySelector(s2); let info = null;
  const getText = () => src ? src.text : q('.xt').value;
  const upd = () => {
    const t = getText(); info = t && t.trim() ? vaultInfo(t) : null; const two = !!(info && info.view);
    q('.xh').innerHTML = two ? '<b>Para firmar, escribí tu contraseña de ENVÍO</b> (la segunda; no la de la app). La cartera no guarda claves: se calcula, se firma y se borra.' : '<b>Para firmar, escribí la contraseña de tu bóveda.</b> La cartera no guarda claves: se calcula, se firma y se borra.';
    q('.xl').textContent = two ? 'Contraseña de ENVÍO' : 'Contraseña de la bóveda';
    q('.xppb').classList.toggle('hidden', !(info && info.pp)); q('.xkb').classList.toggle('hidden', !(info && info.k2));
    const i = q('.xi'); if (t && t.trim() && !info) { i.className = 'status xi err'; i.textContent = 'Eso no parece una bóveda de HTF Wallet.'; } else if (info && !src) { i.className = 'status xi ok'; i.textContent = '✓ Bóveda lista' + (pre && t === pre ? ' (la recordada en esta app; podés elegir otra)' : '') + '. Escribí tu contraseña.'; } else { i.className = 'status xi'; i.textContent = ''; }
  };
  if (!src) {
    q('.xf').onchange = async e => { try { const t = await readFileText(e.target.files[0], 200000); if (t != null) { q('.xt').value = t; upd(); q('.xpw').focus(); } } catch (er) { const i = q('.xi'); i.className = 'status xi err'; i.textContent = er.message; } e.target.value = ''; };
    q('.xt').addEventListener('input', upd); if (pre) q('.xt').value = pre;
  }
  q('.xkf').onchange = async e => { const m = q('.xks'); try { const t = await readFileText(e.target.files[0], 20000); if (t != null) { llaveParse(t); q('.xk').value = t; m.className = 'mini xks ok'; m.textContent = '✓ Llave cargada.'; } } catch (er) { m.className = 'mini xks err'; m.textContent = er.message; } e.target.value = ''; };
  upd();
  return {
    async collect() {
      const text = getText(); if (!text || !text.trim()) throw new Error('Falta abrir tu bóveda cifrada (archivo htf-boveda-….json).');
      if (!info) throw new Error('Eso no parece una bóveda de HTF Wallet.');
      if (!q('.xpw').value) throw new Error('Escribí la contraseña' + (info.view ? ' de ENVÍO.' : ' de la bóveda.'));
      if (info.k2 && !q('.xk').value.trim()) throw new Error('Esta bóveda tiene 2FA: abrí tu llave de firma (htf-llave-firma-….txt) o escribí su código.');
      thrGate(); let K; try { K = await openSecret({ text, pw: q('.xpw').value, pp: q('.xpp').value, llave: q('.xk').value, n: info.n }); } catch (e) { thrFail(e); throw e; } thrOk(); try { checkShown(K); } catch (e) { wipeK(K); throw e; } return K;
    },
    clear() { host.querySelectorAll('input[type=password],textarea').forEach(i => i.value = ''); const m = q('.xks'); if (m) m.textContent = ''; }
  };
}

// ================= Solicitudes de transacción (JSON) =================
const need = (cond, msg) => { if (!cond) throw new Error(msg); };
const ago = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
function download(name, text) { const u = URL.createObjectURL(new Blob([text], { type: 'application/json' })); const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
const tokOfContract = (net, c) => TOK[net].find(t => t[1].toLowerCase() === String(c).toLowerCase());
function readReq(txt) {
  let r; try { r = JSON.parse(txt); } catch { throw new Error('Eso no es un archivo de solicitud válido (JSON ilegible).'); }
  need(r && r.htf === 'unsigned' && r.v === 1, 'No es una solicitud sin firmar de HTF Cartera.');
  need(NET[r.net] && NET[r.net].fam === r.fam && r.tx && r.from, 'La solicitud está incompleta o es de una red desconocida.');
  return r;
}
// Reconstruye lo que se va a firmar A PARTIR DE LOS CAMPOS y devuelve el texto que se le muestra a la persona.
const EVM_FEECAP = { eth: '0.05', bsc: '0.02', pol: '30', arb: '0.005', base: '0.005', op: '0.005' };
function describeReq(r) {
  const C = NET[r.net], t = r.tx; let to, rows;
  if (r.fam === 'evm') {
    need(t.chainId === C.cid, 'La solicitud dice chainId ' + t.chainId + ' pero ' + C.label + ' es ' + C.cid + '.');
    need(evmCheckAddr(t.to) && evmCheckAddr(r.from), 'Dirección EVM inválida en la solicitud.');
    const gp = BigInt(t.gasPrice), gl = BigInt(t.gasLimit), fee = gp * gl; let sym, dec, amt;
    need(gl >= 21000n && gl <= 3000000n && gp > 0n, 'Gas inválido en la solicitud.');
    need(fee <= parseUnits(EVM_FEECAP[r.net] || '0.01', 18), 'La comisión (' + fmtUnits(fee, 18, 8) + ' ' + C.native + ') supera el tope de seguridad de ' + (EVM_FEECAP[r.net] || '0.01') + ' ' + C.native + '. Se rechaza (¿servidor alterado?).');
    if (!t.data) { to = t.to; sym = C.native; dec = 18; amt = BigInt(t.value); need(!tokOfContract(r.net, t.to), 'El destino es un contrato de token: se perderían los fondos.'); }
    else {
      const tk = tokOfContract(r.net, t.to); need(tk, 'La solicitud llama a un contrato desconocido. Se rechaza.');
      need(/^a9059cbb0{24}[0-9a-f]{104}$/.test(t.data) && BigInt(t.value) === 0n, 'Los datos del token no son una transferencia normal.');
      to = checksum(t.data.slice(32, 72)); amt = BigInt('0x' + t.data.slice(72)); sym = tk[0]; dec = tk[2];
    }
    rows = [['Red', C.label], ['Activo', sym], ['Monto', fmtUnits(amt, dec, dec) + ' ' + sym], ['Comisión máx.', fmtUnits(fee, 18, 10) + ' ' + C.native], ['Desde', r.from.slice(0, 8) + '…' + r.from.slice(-6)]];
  } else if (r.fam === 'tron') {
    to = t.to; tronAddrBytes(to); tronAddrBytes(r.from); const amt = BigInt(t.amount);
    const tk = t.kind === 'trc20' ? tronTok(t.contract || TRON_USDT) : null; need(t.kind !== 'trc20' || tk, 'La solicitud usa un contrato TRON desconocido. Se rechaza.');
    rows = t.kind === 'trc20' ? [['Red', 'TRON (TRC20)'], ['Activo', tk[0] + ' · ' + tk[3]], ['Monto', fmtUnits(amt, tk[2], tk[2]) + ' ' + tk[0]], ['Comisión', 'se paga en TRX (energía): típicamente 13–30 TRX; tope 100 TRX']] :
      [['Red', 'TRON'], ['Activo', 'TRX'], ['Monto', fmtUnits(amt, 6, 6) + ' TRX'], ['Comisión', 'ancho de banda (gratis o ≈ 0.3 TRX) · 1 TRX extra si el destino es nuevo']];
    need(t.kind === 'trc20' || t.kind === 'trx', 'Tipo de transacción TRON desconocido.'); need(!TRON_TOK.some(x => x[1] === to), 'El destino es el contrato de un token: se perderían los fondos.');
    rows.push(['Vence', new Date(t.exp).toLocaleString('es')]);
  } else if (r.fam === 'btc' || r.fam === 'ltc') {
    const U = UTXO[r.fam], TK = r.fam.toUpperCase();
    need(t.outputs.length >= 1 && t.outputs.length <= 2 && t.inputs.length >= 1, 'Estructura de la transacción inválida.');
    to = t.outputs[0].addr; btcScript(to, r.fam); if (t.outputs[1]) need(t.outputs[1].addr === r.from, 'La salida de cambio no vuelve a tu dirección. Se rechaza.');
    const tin = t.inputs.reduce((s, x) => s + BigInt(x.value), 0n), tout = t.outputs.reduce((s, x) => s + BigInt(x.value), 0n), fee = tin - tout; need(fee > 0n, 'La comisión es inválida.');
    need(fee * 100n < tin * 10n, 'La comisión es más del 10 % de lo que se gasta. Se rechaza.');
    rows = [['Red', U.name], ['Monto', fmtUnits(BigInt(t.outputs[0].value), 8, 8) + ' ' + TK], ['Comisión', fmtUnits(fee, 8, 8) + ' ' + TK], ['Cambio a tu dirección', t.outputs[1] ? fmtUnits(BigInt(t.outputs[1].value), 8, 8) + ' ' + TK : 'ninguno'], ['Monedas usadas', String(t.inputs.length)]];
  } else if (r.fam === 'sol') {
    to = t.to; need(b58decode(to).length === 32, 'Dirección Solana inválida.'); rows = [['Red', 'Solana'], ['Monto', fmtUnits(BigInt(t.lamports), 9, 9) + ' SOL'], ['Comisión', '0.000005 SOL']];
  } else if (r.fam === 'near') {
    to = t.to; rows = [['Red', 'NEAR'], ['Monto', fmtUnits(BigInt(t.amt), 24, 8) + ' NEAR'], ['Comisión', '≈ 0.0003 NEAR'], ['Número de operación', t.nonce]];
  } else throw new Error('Red sin firma');
  return { to, rows, warn: r.warn || '' };
}
function tronRawFor(r) {
  const t = r.tx, o = { refBlockBytes: fromHex(t.rbb), refBlockHash: fromHex(t.rbh), expiration: t.exp, timestamp: t.ts }, amt = BigInt(t.amount);
  return t.kind === 'trx' ? tronRawData({ ...o, contractType: 1, paramUrl: 'type.googleapis.com/protocol.TransferContract', paramValue: tronTransferParam(r.from, t.to, amt) })
    : tronRawData({ ...o, contractType: 31, paramUrl: 'type.googleapis.com/protocol.TriggerSmartContract', paramValue: tronTrc20Param(r.from, tronTok(t.contract || TRON_USDT)[1], t.to, amt), feeLimit: 100000000 });
}
function signReq(r, K) { // → { payload, txid }
  describeReq(r); const t = r.tx, k = privFor(K, r.fam, r.from);
  try {
    if (r.fam === 'evm') { const x = evmSignLegacy(k, { nonce: BigInt(t.nonce), gasPrice: BigInt(t.gasPrice), gasLimit: BigInt(t.gasLimit), to: t.to, value: BigInt(t.value), data: t.data ? fromHex(t.data) : new Uint8Array(0), chainId: t.chainId }); return { payload: { raw: x.raw }, txid: x.hash }; }
    if (r.fam === 'tron') {
      const raw = tronRawFor(r);
      const x = tronSign(k, raw); return { payload: { txHex: x.txHex }, txid: x.txid };
    }
    if (r.fam === 'btc' || r.fam === 'ltc') { const x = btcSignP2WPKH(k, t.inputs, t.outputs.map(o => ({ script: btcScript(o.addr, r.fam), value: Number(o.value) }))); return { payload: { raw: x.raw }, txid: x.txid }; }
    if (r.fam === 'sol') { const x = solTransfer(k, r.from, t.to, BigInt(t.lamports), t.bh); return { payload: { b64: x.b64 }, txid: x.sig }; }
    if (r.fam === 'near') { const x = nearTransfer(k, r.from, fromHex(t.pub), BigInt(t.nonce), t.to, b58decode(t.bh), BigInt(t.amt)); return { payload: { b64: x.b64 }, txid: x.hash }; }
  } finally { zero(k); }
  throw new Error('Red sin firma');
}
// Comprueba que la transacción firmada es la misma que describe la solicitud (si alguien cambió el archivo, se rechaza)
function payloadMatches(sg) {
  const r = sg.req, t = r.tx, p = sg.payload || {}, lo = x => String(x || '').toLowerCase();
  if (r.fam === 'evm') {
    need(/^0x[0-9a-f]+$/i.test(p.raw || ''), 'Archivo firmado sin transacción válida.');
    const raw = fromHex(p.raw.slice(2)), b0 = raw[0]; need(b0 >= 0xc0, 'Transacción EVM ilegible.');
    const hl = b0 <= 0xf7 ? 1 : 1 + (b0 - 0xf7);
    const items = [rlpInt(BigInt(t.nonce)), rlpInt(BigInt(t.gasPrice)), rlpInt(BigInt(t.gasLimit)), fromHex(t.to.slice(2)), rlpInt(BigInt(t.value)), t.data ? fromHex(t.data) : new Uint8Array(0)].map(x => hex(rlp(x))).join('');
    need(hex(raw.slice(hl)).startsWith(items), 'La transacción firmada NO coincide con la solicitud (destino, monto o comisión cambiados). No se transmite.');
    need(lo(sg.txid) === '0x' + hex(keccak256(raw)), 'El ID del archivo no coincide con la transacción. No se transmite.');
    const tail = rlpDecodeTail(raw.slice(hl + items.length / 2)); need(tail === BigInt(t.chainId) * 2n + 35n || tail === BigInt(t.chainId) * 2n + 36n, 'La firma es de otra red. No se transmite.');
  } else if (r.fam === 'tron') {
    need(/^[0-9a-f]+$/i.test(p.txHex || ''), 'Archivo firmado sin transacción válida.'); need(lo(p.txHex).includes(hex(tronRawFor(r))), 'La transacción firmada NO coincide con la solicitud. No se transmite.');
  } else if (r.fam === 'btc' || r.fam === 'ltc') {
    const raw = lo(p.raw); need(/^[0-9a-f]+$/.test(raw), 'Archivo firmado sin transacción válida.');
    const le8 = v => { let x = BigInt(v), o = ''; for (let i = 0; i < 8; i++) { o += (Number(x & 255n)).toString(16).padStart(2, '0'); x >>= 8n; } return o; };
    for (const o of t.outputs) { const sc = btcScript(o.addr, r.fam); need(raw.includes(le8(o.value) + sc.length.toString(16).padStart(2, '0') + hex(sc)), 'Una salida de la transacción firmada NO coincide con la solicitud. No se transmite.'); }
    for (const i of t.inputs) need(raw.includes(hex(fromHex(i.txid).reverse()) + hex(new Uint8Array(new Uint32Array([i.vout]).buffer))), 'Una entrada no coincide con la solicitud. No se transmite.');
    need((raw.match(/./g).length) < 200000, 'Transacción demasiado grande.');
  } else if (r.fam === 'near') {
    const b = atob(p.b64 || ''); need(b.includes(t.to) && b.includes(r.from), 'La transacción firmada NO coincide con la solicitud. No se transmite.');
  }
}
function rlpDecodeTail(b) { // primer entero RLP (v) después de los 6 campos
  const x = b[0]; if (x < 0x80) return BigInt(x); const n = x - 0x80; let v = 0n; for (let i = 1; i <= n; i++) v = (v << 8n) | BigInt(b[i]); return v;
}
async function broadcast(sg) {
  payloadMatches(sg);
  const C = NET[sg.net], p = sg.payload;
  if (sg.fam === 'tron' && sg.req && sg.req.tx.exp < Date.now()) throw new Error('Esta transacción de TRON venció (' + new Date(sg.req.tx.exp).toLocaleString('es') + '). Creá una solicitud nueva.');
  if (sg.fam === 'evm') { const h = await rpc(C.rpc, 'eth_sendRawTransaction', [p.raw]); return { txid: /^0x[0-9a-fA-F]{64}$/.test(h || '') ? h : sg.txid }; }
  if (sg.fam === 'tron') {
    const r = await postJson(API.tron + '/wallet/broadcasthex', { transaction: p.txHex });
    if (!r.result && !r.txid) throw new Error('La red rechazó la transacción: ' + (r.message ? new TextDecoder().decode(fromHex(r.message)) : JSON.stringify(r).slice(0, 200)));
    return { txid: /^[0-9a-f]{64}$/.test(r.txid || '') ? r.txid : sg.txid };
  }
  if (sg.fam === 'btc' || sg.fam === 'ltc') { const r = await jf(API[sg.fam] + '/tx', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: p.raw }); return { txid: typeof r === 'string' && /^[0-9a-f]{64}$/.test(r.trim()) ? r.trim() : sg.txid }; }
  if (sg.fam === 'sol') { const r = await rpc(API.sol, 'sendTransaction', [p.b64, { encoding: 'base64', preflightCommitment: 'confirmed' }]); return { txid: /^[1-9A-HJ-NP-Za-km-z]{60,100}$/.test(r || '') ? r : sg.txid }; }
  if (sg.fam === 'near') {
    const r = await rpc(API.near, 'send_tx', { signed_tx_base64: p.b64, wait_until: 'EXECUTED_OPTIMISTIC' });
    const st = r && r.status; if (st && st.Failure) throw new Error('La red rechazó la transacción: ' + JSON.stringify(st.Failure).slice(0, 200));
    const hh = r && r.transaction && r.transaction.hash; return { txid: /^[1-9A-HJ-NP-Za-km-z]{30,60}$/.test(hh || '') ? hh : sg.txid };
  }
  throw new Error('Red sin envío');
}
const kvRows = rows => rows.map(([k, v]) => '<div class="kv"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>').join('');
function confirmBox(d, need4, note) {
  return '<div class="confirm"><div class="mini">DESTINO (verificá cada carácter)</div><div class="addr big">' + esc(grp(d.to, d.to.startsWith('0x') ? 6 : 4)) + '</div>' + kvRows(d.rows) +
    (note ? '<div class="status ok">' + esc(note) + '</div>' : '') +
    (d.warn ? '<div class="status err">' + esc(d.warn) + '</div>' : '') +
    (need4 ? '<div class="l4"><div class="mini">🛡 <b>Anti-virus de portapapeles:</b> escribí los <b>últimos 4 caracteres</b> del destino leyéndolos de la <b>fuente original</b> (el mensaje o el QR de quien te pide el pago), no de esta pantalla.</div><input type="text" class="l4i" maxlength="4" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="····"></div>' : '') +
    '<label class="chk"><input type="checkbox" class="okc"> Revisé la dirección y el monto. Entiendo que un envío no se puede deshacer.</label></div>';
}
// Habilita el botón solo con la casilla marcada y (si se pide) los 4 últimos caracteres correctos. Devuelve una función que dice si está listo.
function armConfirm(root, btn, to, need4) {
  const c = root.querySelector('.okc'), f = root.querySelector('.l4i'), tail = String(to).slice(-4).toLowerCase();
  const ready = () => !!(c && c.checked) && (!need4 || !!(f && f.value.trim().toLowerCase() === tail));
  const upd = () => { btn.disabled = !ready(); if (f) { const v = f.value.trim(); f.style.borderColor = v.length < 4 ? '' : v.toLowerCase() === tail ? 'var(--ok)' : 'var(--danger)'; } };
  if (c) c.onchange = upd; if (f) f.oninput = upd; upd(); return ready;
}
// ---- Memoria de destinos (anti "envenenamiento" de direcciones) ----
// Se guarda solo una huella (hash) + 4 caracteres del principio y 4 del final: no la dirección completa.
const DK = 'htf.cartera.dest';
const destNorm = to => /^0x/i.test(to) ? String(to).toLowerCase() : String(to);
const destVar = to => destNorm(to).replace(/^(0x|bc1q|bc1p|ltc1q|t1|UQ|EQ)/, '');
const destHash = (fam, to) => hex(sha256(utf8('htf-dest|' + fam + '|' + destNorm(to)))).slice(0, 32);
function destList() { try { const l = JSON.parse(localStorage.getItem(DK) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } }
function destCheck(fam, to) {
  const h = destHash(fam, to), v = destVar(to), p = v.slice(0, 4).toLowerCase(), q = v.slice(-4).toLowerCase(); let known = false;
  const mine = (S.all || []).map(a => a && a[fam]).filter(Boolean);
  for (const m of mine) {
    if (destNorm(m) === destNorm(to)) known = true;
    else { const mv = destVar(m); if (mv.slice(0, 4).toLowerCase() === p && mv.slice(-4).toLowerCase() === q) throw new Error('⚠ ALERTA: el destino se PARECE a una de tus propias direcciones (mismo principio y final) pero NO es la misma. Es la técnica de "envenenamiento de direcciones". No se firmó nada. Copiá la dirección desde la fuente original.'); }
  }
  for (const e of destList()) {
    if (!e || e.f !== fam) continue;
    if (e.h === h) known = true;
    else if (e.p === p && e.s === q) throw new Error('⚠ ALERTA: el destino se PARECE a una dirección a la que ya enviaste antes (mismo principio y final) pero NO es la misma. Es la técnica de "envenenamiento de direcciones". No se firmó nada.');
  }
  return { known };
}
function destRemember(fam, to) {
  try { const h = destHash(fam, to), v = destVar(to), l = destList().filter(e => e && e.h !== h); l.unshift({ f: fam, h, p: v.slice(0, 4).toLowerCase(), s: v.slice(-4).toLowerCase(), t: Date.now() }); localStorage.setItem(DK, JSON.stringify(l.slice(0, 300))); } catch { }
}
// ---- Freno a intentos de contraseña (en esta sesión) ----
const TH = { n: 0, until: 0 };
function thrGate() { const w = TH.until - Date.now(); if (w > 0) throw new Error('Demasiados intentos fallidos. Esperá ' + Math.ceil(w / 1000) + ' s y probá de nuevo.'); }
function thrFail(e) { if (/incorrecta|no es la de esta|no es la correcta|mal copiada/i.test((e && e.message) || '')) { TH.n++; if (TH.n >= 3) TH.until = Date.now() + Math.min(120000, 4000 * 2 ** (TH.n - 3)); } }
const thrOk = () => { TH.n = 0; TH.until = 0; };
const explorerLink = (C, txid) => C.ex ? '<button data-copy="' + esc(C.ex + txid) + '">Copiar enlace al explorador</button> ' : '';

// ================= Enviar =================
const SENDERS = {};
function amountOf(inp, bal, a, reserve = 0n) {
  if (inp.max) { const v = (a.native ? bal.native - reserve : bal.tokens[a.s]); need(v > 0n, 'No hay saldo suficiente.'); return v; }
  const v = parseUnits(inp.amt, a.d); need(v > 0n, 'El monto debe ser mayor que cero.'); return v;
}
const balOk = id => { const b = S.bal[id]; need(b && !b.err && !b.loading, 'Esperá a que cargue el saldo (o actualizá) antes de enviar.'); return b; };
const mkReq = (id, from, tx, warn) => ({ htf: 'unsigned', v: 1, net: id, fam: NET[id].fam, created: ago(), from, tx, warn: warn || '' });

function openSend(id) {
  const C = NET[id];
  if (C.noSend) { openModal('Enviar · ' + C.label, el('<div class="status">' + esc(C.noSend) + '</div>')); return; }
  const toks = TOKENS_OF(id).filter(t => id !== 'sol' && id !== 'near' && id !== 'ton' && (t.s === 'USDT' || t.s === 'USDC' || ((S.bal[id] && S.bal[id].tokens && S.bal[id].tokens[t.s]) || 0n) > 0n));   // SPL y NEP-141: solo recibir/ver en esta versión
  const assets = [{ s: C.native, d: C.dec, native: true }, ...toks.map(t => ({ ...t, native: false }))];
  const canOff = id !== 'sol';
  const n = el('<div class="send"><label class="l" for="sAsset">Activo</label><select id="sAsset">' + assets.map((x, i) => '<option value="' + i + '">' + x.s + (x.native ? ' (' + C.label + ')' : ' · token') + '</option>').join('') + '</select>' +
    '<label class="l" for="sTo">Destino</label><input type="text" id="sTo" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="pegá la dirección">' +
    '<label class="l" for="sAmt">Monto</label><div class="row"><input type="text" id="sAmt" inputmode="decimal" autocomplete="off" placeholder="0.0" style="flex:1 1 140px"><button id="sMax" style="flex:0 0 auto">Máx</button></div>' +
    ((id === 'btc' || id === 'ltc') ? '<label class="l" for="sFee">Velocidad (comisión)</label><select id="sFee"><option value="fastestFee">Rápida</option><option value="halfHourFee" selected>Normal (~30 min)</option><option value="hourFee">Lenta (~1 h)</option><option value="economyFee">Económica</option></select>' : '') +
    '<label class="l" for="sHow">¿Cómo querés firmar?</label><select id="sHow">' + (S.watch ? '' : '<option value="now">Ahora, en este dispositivo (te pide la contraseña de ENVÍO)</option>') + (canOff ? '<option value="off">Después, en un dispositivo SIN conexión (guarda una solicitud)</option>' : '') + '</select>' +
    (!canOff ? '<div class="mini">Solana solo se firma ahora: su transacción vence en ~1 minuto, no sirve para llevarla a otro dispositivo.</div>' : '') +
    '<div class="status" id="sOut"></div><div id="sPrev"></div><div id="sSec"></div><div class="row"><button class="primary" id="sGo">Revisar envío</button></div></div>');
  openModal('Enviar · ' + C.label, n, id);
  const $s = q => n.querySelector(q); let plan = null, busy = false, sf = null;
  const out = (cls, msg) => { $s('#sOut').className = 'status ' + cls; $s('#sOut').textContent = msg; };
  const asset = () => assets[+$s('#sAsset').value], offl = () => $s('#sHow').value === 'off';
  const inputs = () => ({ asset: asset(), to: $s('#sTo').value.trim(), amt: $s('#sAmt').value.trim(), max: $s('#sAmt').dataset.max === '1', fee: (id === 'btc' || id === 'ltc') ? $s('#sFee').value : null, offline: offl() });
  const reset = () => { plan = null; sf = null; $s('#sPrev').textContent = ''; $s('#sSec').textContent = ''; $s('#sGo').textContent = 'Revisar envío'; $s('#sGo').disabled = false; };
  for (const q of ['#sAsset', '#sTo', '#sAmt', '#sHow']) $s(q).addEventListener('input', () => { if (q === '#sAmt') $s('#sAmt').dataset.max = ''; reset(); });
  if (id === 'btc' || id === 'ltc') $s('#sFee').addEventListener('change', reset);
  $s('#sMax').onclick = () => { const b = S.bal[id]; if (!b || b.err || b.loading) { out('err', 'Primero esperá a que cargue el saldo.'); return; } const a = asset(); const v = a.native ? b.native : b.tokens[a.s]; $s('#sAmt').value = fmtUnits(v || 0n, a.d, a.d); $s('#sAmt').dataset.max = '1'; reset(); };
  $s('#sGo').onclick = async () => {
    if (busy) return; busy = true; $s('#sGo').disabled = true; let K = null;
    try {
      if (!plan) {
        out('', 'Consultando la red…'); const inp = inputs();
        if (!inp.to) throw new Error('Falta la dirección de destino.'); if (!inp.amt && !inp.max) throw new Error('Falta el monto.');
        const req = await SENDERS[C.fam](id, inp); const d = describeReq(req), dc = destCheck(C.fam, d.to); plan = { req, d, off: inp.offline, need4: !dc.known };
        $s('#sPrev').innerHTML = confirmBox(d, plan.need4, dc.known ? '✓ Ya enviaste antes a esta misma dirección (o es tuya).' : '');
        if (!plan.off) { sf = secretForm($s('#sSec'), S.src); }
        out('ok', plan.off ? 'Revisá los datos y marcá la casilla para guardar la solicitud.' : 'Revisá los datos, marcá la casilla y escribí tu contraseña de ENVÍO.');
        $s('#sGo').textContent = plan.off ? 'Guardar solicitud' : 'Firmar y enviar'; $s('#sGo').disabled = true;
        plan.armed = armConfirm(n, $s('#sGo'), d.to, plan.need4);
      } else if (plan.off) {
        if (!plan.armed()) throw new Error('Completá la verificación del destino.'); destRemember(C.fam, plan.d.to);
        const txt = JSON.stringify(plan.req, null, 2), fn = 'solicitud-' + id + '-' + Date.now() + '.json'; download(fn, txt); REQS.add(reqHash(plan.req)); const qd = plan.d;
        $s('#sPrev').innerHTML = '<div class="mini">Se descargó <b>' + esc(fn) + '</b>. Llevalo (pendrive) al dispositivo sin conexión y abrí “Firmar sin conexión”. También podés copiar el texto:</div><textarea readonly class="out" rows="6">' + esc(txt) + '</textarea>';
        $s('#sPrev').insertAdjacentHTML('afterbegin', '<div class="row"><button class="primary sqb" type="button">📱 Mostrar la solicitud como QR (sin cables)</button></div><div class="sqh"></div>');
        $s('.sqb').onclick = async () => { try { const pk = await qrPack('r', txt); $s('.sqb').classList.add('hidden'); qrShow($s('.sqh'), pk, 'Solicitud sin firmar · ' + C.label + ' · ' + qd.rows.map(r => r[1]).slice(0, 3).join(' · ') + '. En el dispositivo SIN conexión: «Firmar sin conexión» → «Escanear QR».'); } catch (e) { out('err', e.message); } };
        $s('#sGo').classList.add('hidden'); out('ok', '✓ Solicitud guardada. Todavía NO se envió nada.'); plan = null;
      } else {
        if (!plan.armed()) throw new Error('Completá la verificación del destino.');
        out('', 'Abriendo tu clave… (puede tardar unos segundos)'); const p = plan; K = await sf.collect();
        out('', 'Firmando y enviando…'); const sg = signReq(p.req, K); wipeK(K); K = null; sf.clear(); plan = null;
        const r = await broadcast({ ...sg, net: id, fam: C.fam, req: p.req }); destRemember(C.fam, p.d.to);
        $s('#sPrev').textContent = ''; $s('#sSec').textContent = ''; $s('#sGo').classList.add('hidden');
        out('ok', '✓ Enviada. ID: ' + r.txid);
        $s('#sPrev').innerHTML = explorerLink(C, r.txid) + '<div class="mini">Puede tardar unos segundos o minutos en confirmarse. Actualizá el saldo después.</div>';
        setTimeout(() => loadBal(id), 4000);
      }
    } catch (e) { wipeK(K); out('err', e.message); if (!(plan && !plan.off && sf)) reset(); }
    busy = false; if (!plan) $s('#sGo').disabled = false; else $s('#sGo').disabled = !(plan.armed && plan.armed());
  };
}

// ---------- EVM ----------
SENDERS.evm = async (id, inp) => {
  const C = NET[id], a = inp.asset, from = addr(id), to = inp.to, b = balOk(id);
  need(evmCheckAddr(to), 'La dirección no es válida (o tiene mayúsculas/minúsculas incorrectas).');
  need(to.toLowerCase() !== from.toLowerCase(), 'El destino es tu propia dirección.');
  const cid = parseInt(await rpc(C.rpc, 'eth_chainId', []), 16); need(cid === C.cid, 'El servidor respondió otra red (chainId ' + cid + '). No se firmó nada.');
  const known = TOK[id].map(t => t[1].toLowerCase()); need(!known.includes(to.toLowerCase()), 'Ese destino es el contrato de un token, no una persona: se perderían los fondos.');
  const [nonce, gp] = await Promise.all([rpc(C.rpc, 'eth_getTransactionCount', [from, 'pending']), rpc(C.rpc, 'eth_gasPrice', [])]);
  const gasPrice = hx0(gp) * (inp.offline ? 150n : 112n) / 100n + 1n;
  let value = 0n, data = new Uint8Array(0), target = to, amount;
  if (a.native) {
    const tmp = await rpc(C.rpc, 'eth_estimateGas', [{ from, to, value: '0x1' }]).catch(e => { throw new Error('La red rechazó el envío: ' + e.message); });
    const gasLimit = hx0(tmp) < 21000n ? 21000n : hx0(tmp), fee = gasLimit * gasPrice;
    amount = amountOf(inp, b, a, fee + C.reserve); need(b.native >= amount + fee, 'Saldo insuficiente para el monto más la comisión (' + fmtUnits(fee, 18) + ' ' + C.native + ').');
    value = amount; return mk(gasLimit);
  } else {
    amount = amountOf(inp, b, a); need((b.tokens[a.s] || 0n) >= amount, 'Saldo de ' + a.s + ' insuficiente.');
    data = erc20Data(to, amount); target = a.a;
    const est = await rpc(C.rpc, 'eth_estimateGas', [{ from, to: target, data: '0x' + hex(data) }]).catch(e => { throw new Error('La red rechazó el envío: ' + e.message); });
    const gasLimit = hx0(est) * 125n / 100n, fee = gasLimit * gasPrice;
    need(b.native >= fee + C.reserve, 'Necesitás ' + C.native + ' para pagar la comisión (≈ ' + fmtUnits(fee, 18) + ' ' + C.native + ').');
    return mk(gasLimit);
  }
  function mk(gasLimit) {
    return mkReq(id, from, { nonce: String(hx0(nonce)), gasPrice: String(gasPrice), gasLimit: String(gasLimit), to: target, value: String(value), data: hex(data), chainId: C.cid });
  }
};

// ---------- TRON ----------
SENDERS.tron = async (id, inp) => {
  const a = inp.asset, from = addr('tron'), to = inp.to, b = balOk('tron'); tronAddrBytes(to);
  need(to !== from, 'El destino es tu propia dirección.'); need(!TRON_TOK.some(x => x[1] === to), 'Ese destino es el contrato de un token: se perderían los fondos.');
  const amount = a.native ? amountOf(inp, b, a, 0n) : amountOf(inp, b, a);
  if (a.native) need(b.native >= amount, 'Saldo insuficiente.'); else need((b.tokens[a.s] || 0n) >= amount, 'Saldo de ' + a.s + ' insuficiente.');
  const blk = await postJson(API.tron + '/wallet/getnowblock', {});
  const rd = blk.block_header.raw_data, bid = fromHex(blk.blockID);
  need(bid.length === 32 && rd.number >= 0, 'Bloque inválido recibido del servidor.');
  const rb = Uint8Array.from([(rd.number >> 8) & 255, rd.number & 255]);
  let warn = '', act = null;
  try { const r = await jf(API.tron + '/v1/accounts/' + to); act = !!(r.data && r.data.length); } catch { }
  const kind = a.native ? 'trx' : 'trc20';
  if (!a.native && b.native < 30000000n) warn = 'Tenés ' + fmtUnits(b.native, 6) + ' TRX. Un envío de tokens suele necesitar 13–30 TRX para energía; si no alcanza, la transacción falla y pierde la comisión. Se recomienda tener al menos 30 TRX.';
  if (a.native && act === false) warn = 'El destino es una cuenta nueva (sin actividad): la red cobra ≈ 1 TRX extra para activarla.';
  return mkReq('tron', from, { kind, ...(a.native ? {} : { contract: a.a }), to, amount: String(amount), rbb: hex(rb), rbh: hex(bid.slice(8, 16)), exp: rd.timestamp + (inp.offline ? 3600000 : 60000), ts: Date.now() }, warn);
};

// ---------- Bitcoin ----------
const OUT_VB = s => s.length === 22 ? 31 : s.length === 25 ? 34 : s.length === 23 ? 32 : 43;
const sendUtxo = async (id, inp) => {
  const a = inp.asset, from = addr(id), to = inp.to, myScript = btcScript(from, id), dest = btcScript(to, id);
  need(to !== from, 'El destino es tu propia dirección.');
  const [fees, ut] = await Promise.all([jf(API[id] + '/v1/fees/recommended'), jf(API[id] + '/address/' + from + '/utxo')]);
  const rate = Math.max(1, Math.ceil(Number(fees[inp.fee] || fees.halfHourFee || 5)));
  need(Number.isFinite(rate) && rate <= 1000, 'El servidor informó una tarifa anormal (' + rate + ' sat/vB). No se firmó nada; probá más tarde.');
  const utxos = ut.filter(u => u.status && u.status.confirmed).sort((x, y) => y.value - x.value);
  need(utxos.length, 'No hay monedas confirmadas para gastar todavía.');
  const total = utxos.reduce((s, u) => s + BigInt(u.value), 0n), DUST = id === 'ltc' ? 10000n : 546n;
  const vb = (nin, outs) => 11 + 68 * nin + outs.reduce((s, x) => s + OUT_VB(x), 0);
  let sel, sendAmt, change = 0n, fee;
  if (inp.max) { sel = utxos; fee = BigInt(Math.ceil(vb(sel.length, [dest]) * rate)); sendAmt = total - fee; }
  else {
    sendAmt = parseUnits(inp.amt, 8); sel = [];
    let acc = 0n;
    for (const u of utxos) { sel.push(u); acc += BigInt(u.value); const f1 = BigInt(Math.ceil(vb(sel.length, [dest, myScript]) * rate)); if (acc >= sendAmt + f1) break; }
    const f2 = BigInt(Math.ceil(vb(sel.length, [dest, myScript]) * rate)), f0 = BigInt(Math.ceil(vb(sel.length, [dest]) * rate));
    need(acc >= sendAmt + f0, 'Saldo confirmado insuficiente para el monto más la comisión.');
    if (acc - sendAmt - f2 >= DUST) { fee = f2; change = acc - sendAmt - f2; } else { fee = acc - sendAmt; change = 0n; }
  }
  need(sendAmt >= DUST, 'El monto es demasiado chico (mínimo ' + DUST + ' unidades mínimas).');
  need(fee * 100n < total * 5n || inp.max, 'La comisión sería más del 5 % de tu saldo; revisá el monto.');
  const outputs = [{ addr: to, value: Number(sendAmt) }]; if (change > 0n) outputs.push({ addr: from, value: Number(change) });
  const inputs = sel.map(u => ({ txid: u.txid, vout: u.vout, value: u.value }));
  return mkReq(id, from, { inputs, outputs }, 'Tarifa: ' + rate + ' sat/vB.');
};
SENDERS.btc = sendUtxo; SENDERS.ltc = sendUtxo;

// ---------- Solana ----------
SENDERS.sol = async (id, inp) => {
  const a = inp.asset, from = addr('sol'), to = inp.to, b = balOk('sol');
  need(b58decode(to).length === 32, 'La dirección de Solana no es válida.'); need(to !== from, 'El destino es tu propia dirección.');
  const FEE = 5000n, lam = inp.max ? b.native - FEE : parseUnits(inp.amt, 9);
  need(lam > 0n, 'No hay saldo suficiente.'); need(b.native >= lam + FEE, 'Saldo insuficiente (la comisión es 0.000005 SOL).');
  const dBal = BigInt((await rpc(API.sol, 'getBalance', [to, { commitment: 'confirmed' }])).value);
  need(dBal > 0n || lam >= 890880n, 'La cuenta destino no existe todavía: el primer envío debe ser de al menos 0.00089088 SOL.');
  const bh = (await rpc(API.sol, 'getLatestBlockhash', [{ commitment: 'confirmed' }])).value.blockhash;
  return mkReq('sol', from, { to, lamports: String(lam), bh });
};

// ---------- NEAR ----------
SENDERS.near = async (id, inp) => {
  const from = addr('near'), to = inp.to.toLowerCase(), b = balOk('near');
  need(/^([a-z\d]+[-_])*[a-z\d]+(\.([a-z\d]+[-_])*[a-z\d]+)*$/.test(to) && to.length >= 2 && to.length <= 64, 'La cuenta destino no es válida (ej.: nombre.near o 64 caracteres hex).');
  need(to !== from, 'El destino es tu propia cuenta.');
  const reserve = (b.storage || 0n) + 2n * 10n ** 21n, GAS = 5n * 10n ** 20n;
  const amt = inp.max ? b.native - reserve - GAS : parseUnits(inp.amt, 24);
  need(amt > 0n, 'No hay saldo suficiente.'); need(b.native >= amt + reserve + GAS, 'Hay que dejar una reserva de ' + fmtUnits(reserve + GAS, 24, 5) + ' NEAR en la cuenta (almacenamiento y comisión).');
  const pub = fromHex(from);   // en NEAR la cuenta implícita ES la clave pública
  const ak = await rpc(API.near, 'query', { request_type: 'view_access_key', finality: 'final', account_id: from, public_key: 'ed25519:' + b58(pub) });
  const nonce = BigInt(ak.nonce) + 1n, bhash = b58decode(ak.block_hash);
  return mkReq('near', from, { to, nonce: String(nonce), bh: b58(bhash), amt: String(amt), pub: hex(pub) }, inp.offline ? 'Esta transacción NEAR vence en ~24 h desde ahora.' : '');
};


// ================= Desbloqueo =================
function renderAccBar() {
  const box = $('accBar'); box.textContent = ''; $('accWrap').classList.toggle('hidden', S.all.length < 2); if (S.all.length < 2) return;
  S.all.forEach((_, i) => { const b = document.createElement('button'); b.textContent = i + 1; b.title = 'Cuenta ' + (i + 1); b.setAttribute('aria-pressed', i === S.acct);
    b.onclick = () => { if (i === S.acct) return; S.gen++; S.acct = i; S.addrs = S.all[i]; S.bal = {}; closeModal(); renderAccBar(); buildCards(); refreshAll(); }; box.appendChild(b); });
  $('accTxt').textContent = 'Cuenta ' + (S.acct + 1) + ' de ' + S.all.length;
}
function showApp(msg) {
  S.last = Date.now(); $('unlock').classList.add('hidden'); $('app').classList.remove('hidden');
  $('mode').textContent = S.watch ? 'SOLO VER' : S.rawOnly ? 'CLAVE SUELTA · EVM + TRON' : 'ABIERTA · ENVIAR PIDE LA CONTRASEÑA DE ENVÍO';
  $('mode').className = 'pill' + (S.watch ? ' dim' : ''); $('tmr').classList.toggle('hidden', !!S.watch);
  renderAccBar(); buildCards(); refreshAll();
}
const seg = (idc, cb) => document.querySelectorAll('#' + idc + ' button').forEach(b => b.onclick = () => { document.querySelectorAll('#' + idc + ' button').forEach(x => x.setAttribute('aria-pressed', x === b)); cb(b.dataset.v); });
seg('umode', v => { for (const m of ['vault', 'words', 'watch']) $('u_' + m).classList.toggle('hidden', m !== v); });
document.querySelectorAll('#umode button')[0].setAttribute('aria-pressed', 'true');
const vSync = () => { // muestra qué tipo de bóveda es y qué contraseña pedir
  const t = $('vTxt').value, info = t.trim() ? vaultInfo(t) : null, o = $('vInfo'), two = !!(info && info.view);
  $('vPwL').textContent = two || !info ? 'Contraseña de la app' : 'Contraseña de la bóveda (de ENVÍO / única)';
  $('vPpBox').classList.toggle('hidden', !(info && info.pp && !two));
  if (info && info.n >= 1 && info.n <= MAXACC) $('uN').value = String(info.n);
  if (!t.trim()) { o.className = 'status'; o.textContent = ''; }
  else if (!info) { o.className = 'status err'; o.textContent = 'Eso no parece una bóveda de HTF Wallet.'; }
  else { o.className = 'status ok'; o.textContent = two ? '✓ Bóveda cargada · ' + info.n + (info.n > 1 ? ' cuentas' : ' cuenta') + '. Escribí la contraseña de la app para ver tus saldos; para enviar se pedirá la de ENVÍO.' : '✓ Bóveda cargada (sin contraseña de la app: se abre con la contraseña de ENVÍO, o con la única que tenga).'; }
};
$('vFile').onchange = async e => { const o = $('vInfo'); try { const t = await readFileText(e.target.files[0], 200000); if (t != null) { $('vTxt').value = t; vSync(); $('vPw').focus(); } } catch (er) { o.className = 'status err'; o.textContent = er.message; } e.target.value = ''; };
$('vTxt').addEventListener('input', vSync);
$('vPw').addEventListener('keydown', e => { if (e.key === 'Enter') $('vGo').click(); });
const uerr = e => { $('uOut').className = 'status err'; $('uOut').textContent = e.message; };
$('vGo').onclick = async () => {
  const o = $('uOut'); o.className = 'status'; $('vGo').disabled = true; let K = null;
  try {
    thrGate(); const text = $('vTxt').value, info = vaultInfo(text);
    if (!text.trim()) throw new Error('Primero abrí tu bóveda (archivo htf-boveda-….json).');
    if (!info) throw new Error('Eso no parece una bóveda de HTF Wallet.');
    if (!$('vPw').value) throw new Error('Escribí la contraseña' + (info.view ? ' de la app.' : ' de la bóveda.'));
    if (info.view) { // ABRIR = solo direcciones. La frase y las claves NO se calculan acá.
      o.textContent = 'Abriendo con la contraseña de la app…'; const all = await viewOpen(info.view, $('vPw').value, info.address);
      need(all.every(a => a && typeof a.evm === 'string' && /^0x[0-9a-fA-F]{40}$/.test(a.evm)) && all[0].evm.slice(2).toLowerCase() === info.address, 'La bóveda y su lista de direcciones no coinciden. No la abras.');
      S.all = all; S.acct = 0; S.addrs = all[0]; S.rawOnly = !all[0].btc; S.src = { text }; S.watch = false;
    } else {
      o.textContent = 'Descifrando… (puede tardar unos segundos)'; K = await openSecret({ text, pw: $('vPw').value, pp: $('vPp').value, n: $('uN').value });
      S.all = K.all; S.acct = 0; S.addrs = K.all[0]; S.rawOnly = !!K.raw; S.src = { text }; S.watch = false; wipeK(K); K = null;
    }
    if ($('uRem').checked) remember(text, S.all.length); else forget();   // se guarda solo el texto CIFRADO; ninguna clave
    thrOk(); $('vPw').value = $('vPp').value = $('vTxt').value = ''; $('vInfo').textContent = ''; o.textContent = ''; showApp();
  } catch (e) { wipeK(K); thrFail(e); uerr(e); }
  $('vGo').disabled = false;
};
$('wGo').onclick = async () => {
  const o = $('uOut'); o.className = 'status'; o.textContent = 'Calculando…'; $('wGo').disabled = true; let K = null;
  try {
    K = await openSecret({ words: $('wMn').value, pp: $('wPp').value, n: $('uN').value });
    S.all = K.all; S.acct = 0; S.addrs = K.all[0]; S.rawOnly = false; S.src = null; S.watch = false;   // las palabras NO se guardan: se piden de nuevo al firmar
    wipeK(K); K = null; $('wMn').value = $('wPp').value = ''; o.textContent = ''; showApp();
  } catch (e) { wipeK(K); uerr(e); }
  $('wGo').disabled = false;
};
function xrpValid(s) { // dirección clásica XRP: alfabeto de Ripple, 25 bytes, prefijo 0x00 y suma de control
  let n = 0n; for (const c of s) { const i = RIPPLE58.indexOf(c); if (i < 0) return false; n = n * 58n + BigInt(i); }
  let h = n.toString(16); if (h.length % 2) h = '0' + h; let b = fromHex(h); let z = 0; for (const c of s) { if (c === RIPPLE58[0]) z++; else break; }
  b = cat(new Uint8Array(z), b); if (b.length !== 25 || b[0] !== 0) return false;
  const c = sha256(sha256(b.slice(0, 21))).slice(0, 4); return c.every((v, i) => v === b[21 + i]);
}
function parseWatch(txt) { // devuelve una lista de cuentas; una dirección distinta de la anterior en la misma red abre la cuenta siguiente
  const all = [], cnt = {}, last = {}; const toks = txt.split(/[\s,;]+/).filter(Boolean);
  const put = (f, v) => { if (last[f] === v) return; const n = cnt[f] = (cnt[f] === undefined ? 0 : cnt[f] + 1); last[f] = v; (all[n] = all[n] || {})[f] = v; };
  for (const t0 of toks) {
    const t = t0.replace(/^[("'<]+|[)"'>.:]+$/g, '');
    try {
      if (/^0x[0-9a-fA-F]{40}$/.test(t)) { if (evmCheckAddr(t)) put('evm', t); continue; }
      if (/^[0-9a-f]{64}$/.test(t)) { put('near', t); continue; }
      if (/^0x[0-9a-fA-F]{64}$/.test(t)) { put('sui', t.toLowerCase()); put('apt', t.toLowerCase()); continue; }
      if (/^t1[1-9A-HJ-NP-Za-km-z]{33}$/.test(t)) { b58checkDecode(t); put('zec', t); continue; }
      if (/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(t)) { const p = b58checkDecode(t); if (p.length === 21 && p[0] === 0x41) put('tron', t); continue; }
      if (/^bc1[0-9a-z]{20,80}$/i.test(t)) { const d = bech32Decode(t); if (d.hrp === 'bc' && d.ver === 0 && d.prog.length === 20) put('btc', t.toLowerCase()); continue; }
      if (/^ltc1[0-9a-z]{20,80}$/i.test(t)) { const d = bech32Decode(t); if (d.hrp === 'ltc' && d.ver === 0 && d.prog.length === 20) put('ltc', t.toLowerCase()); continue; }
      if (/^G[A-Z2-7]{55}$/.test(t)) { put('xlm', t); continue; }
      if (/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(t) && xrpValid(t)) { put('xrp', t); continue; }
      if (/^(UQ|EQ)[A-Za-z0-9_-]{46}$/.test(t)) { put('ton', t); continue; }
      if (/^[48][1-9A-HJ-NP-Za-km-z]{94}$/.test(t)) { if (xmrCheckAddr(t)) put('xmr', t); continue; }
      if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(t) && b58decode(t).length === 32) { put('sol', t); continue; }
    } catch { }
  }
  return all.filter(Boolean).slice(0, MAXACC);
}
$('aGo').onclick = () => {
  const all = parseWatch($('aTxt').value), a = all[0];
  if (!a) { uerr(new Error('No encontré direcciones válidas. Pegá el contenido de direcciones.txt.')); return; }
  S.all = all; S.acct = 0; S.addrs = a; S.watch = true; S.src = null; S.rawOnly = false; $('aTxt').value = ''; $('uOut').textContent = ''; showApp();
};
$('refresh').onclick = refreshAll;
$('logout').onclick = () => wipeAll('Sesión cerrada. Las claves se borraron de la memoria.');
for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => { S.last = Date.now(); }, { passive: true });
const IDLE = 5 * 60 * 1000;
setInterval(() => {
  if (!S.addrs || S.watch) return; const left = IDLE - (Date.now() - S.last);
  if (left <= 0) { wipeAll('Se cerró la sesión por 5 minutos de inactividad.'); return; }
  const t = $('tmr'), sec = Math.ceil(left / 1000); t.textContent = '🔒 ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); t.classList.toggle('low', sec <= 60);
}, 1000);
addEventListener('pagehide', () => { if (S.addrs) wipeAll(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('modal').classList.contains('hidden')) closeModal(); });
$('onlyBal').onchange = () => { for (const id of Object.keys(NET)) renderCard(id); };
document.addEventListener('visibilitychange', () => { if (document.hidden) S.hiddenAt = Date.now(); else if (S.hiddenAt && S.addrs && !S.watch && Date.now() - S.hiddenAt > 3 * 60 * 1000) wipeAll('Se cerró la sesión: la pestaña estuvo oculta más de 3 minutos.'); });
$('hosts').textContent = (document.querySelector('meta[http-equiv="Content-Security-Policy"]').content.match(/connect-src ([^;]+)/) || [, ''])[1].replace(/ /g, '\n');

// ================= Firma sin conexión y transmisión =================
function openVerify() {
  if (S.watch || !S.src) { openModal('Verificar direcciones', el('<div class="status">Solo disponible con una bóveda abierta.</div>')); return; }
  const n = el('<div class="send"><div class="mini">Recalcula <b>todas</b> tus direcciones desde tu frase (con la contraseña de ENVÍO) y las compara con las que ves. Hacelo antes de recibir un depósito grande: si alguien alteró el archivo, lo detecta.</div><div class="vs"></div><div class="status vo"></div><div class="row"><button class="primary vk">Verificar</button></div></div>');
  openModal('Verificar direcciones', n); const q = s2 => n.querySelector(s2), sf = secretForm(q('.vs'), S.src), o = q('.vo');
  q('.vk').onclick = async () => { let K = null; q('.vk').disabled = true; o.className = 'status vo'; o.textContent = 'Recalculando… (puede tardar unos segundos)';
    try { K = await sf.collect(); const c = Math.min(S.all.length, K.all.length); wipeK(K); K = null; sf.clear(); o.className = 'status vo ok'; o.textContent = '✓ Las ' + c + ' cuentas coinciden exactamente con tu frase. Podés recibir con confianza.'; q('.vk').classList.add('hidden'); }
    catch (e) { wipeK(K); o.className = 'status vo err'; o.textContent = e.message; q('.vk').disabled = false; } };
}
function openXmrView() {
  const n = el('<div class="send"><div class="mini">Arma la ficha para abrir tu Monero en <b>Feather</b> en modo <b>solo-vista</b>: ve el saldo exacto y los depósitos de las 10 cuentas, pero <b>no puede mover fondos</b>. Pide tu contraseña de ENVÍO solo para calcular la clave de vista; la clave de gasto no se muestra.</div>' +
    '<label class="l" for="xD">Fecha de creación de la wallet (para no escanear desde 2014)</label><input type="text" id="xD" placeholder="AAAA-MM-DD" autocomplete="off" spellcheck="false"><div class="vs"></div><div class="status vo"></div><div class="vr"></div><div class="row"><button class="primary vk">Armar ficha solo-vista</button></div></div>');
  openModal('Monero · solo-vista para Feather', n, 'xmr'); const q = s2 => n.querySelector(s2), sf = secretForm(q('.vs'), S.src), o = q('.vo');
  let created = ''; try { created = (JSON.parse(S.src.text).htf || {}).created || ''; } catch { }
  q('#xD').value = /^\d{4}-\d{2}-\d{2}$/.test(created) ? created : '';
  q('.vk').onclick = async () => {
    let K = null; q('.vk').disabled = true; o.className = 'status vo'; o.textContent = 'Calculando… (puede tardar unos segundos)';
    try {
      const dv = q('#xD').value.trim(); need(/^\d{4}-\d{2}-\d{2}$/.test(dv) && !isNaN(new Date(dv + 'T00:00:00Z')), 'Escribí la fecha en que creaste la wallet (AAAA-MM-DD). Si no la sabés, poné una fecha anterior: escanea un poco más, pero no se pierde nada.');
      K = await sf.collect(); need(K.seed, 'Esta bóveda no tiene Monero (es una clave suelta EVM/TRON).');
      const v = xmrViewOnly(K.seed, dv + 'T00:00:00Z'); wipeK(K); K = null; sf.clear(); q('.vs').textContent = '';
      need(v.accounts.every((a, i) => !S.all[i] || !S.all[i].xmr || S.all[i].xmr === a), 'Las direcciones Monero de la cartera no coinciden con tu bóveda. No la uses.');
      const txt = 'HTF WALLET - MONERO SOLO-VISTA (Feather)\r\n=======================================\r\nEsta ficha VE el saldo pero NO puede mover fondos. Igual es privada: quien la tenga ve tus movimientos.\r\n\r\nDireccion principal:\r\n' + v.address + '\r\n\r\nClave de vista privada:\r\n' + v.view + '\r\n\r\nAltura de restauracion: ' + v.height + '   (wallet creada ' + dv + ')\r\n\r\nCuentas (subdirecciones):\r\n' + v.accounts.map((a, i) => 'Cuenta ' + (i + 1) + ': ' + a).join('\r\n') + '\r\n\r\nEn Feather: Crear billetera > Restaurar desde claves (o "View-only") > pega la direccion principal y la clave de vista,\r\ndeja vacia la clave de gasto, escribi la altura de restauracion y conecta a un nodo.\r\nLas cuentas 2 a 10 aparecen solas cuando reciben fondos (Feather > Cuentas).\r\nOjo: solo-vista ve todo lo que ENTRA; lo que SALE se ve exacto en la billetera completa (frase de 25 palabras).\r\n';
      o.className = 'status vo ok'; o.textContent = '✓ Ficha lista. Las 10 cuentas coinciden con tu bóveda.';
      q('.vr').innerHTML = kvRows([['Dirección principal', v.address.slice(0, 10) + '…' + v.address.slice(-8)], ['Altura de restauración', String(v.height)], ['Cuentas', '10 (subdirecciones)']]) +
        '<details class="paste"><summary>Ver la ficha completa</summary><textarea readonly class="out" rows="9">' + esc(txt) + '</textarea></details><div class="row"><button class="vdl">Descargar ficha (.txt)</button></div>' +
        '<div class="hint">En Feather: <b>Restaurar desde claves</b> → dirección principal + clave de vista, <b>sin clave de gasto</b>, y la altura de restauración. Guardá la ficha fuera de la nube: no mueve fondos, pero muestra tus movimientos.</div>';
      q('.vdl').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = 'htf-monero-solo-vista-' + dv + '.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
      q('.vk').classList.add('hidden');
    } catch (e) { wipeK(K); o.className = 'status vo err'; o.textContent = e.message; q('.vk').disabled = false; }
  };
}
// ================= Transferencia por QR (sin cables ni pendrive) =================
// jsQR 1.4.0 · Apache-2.0 · https://github.com/cozmo/jsQR · lector de códigos QR (sin red, sin eval). Original: sha256 bc40c8a1…fee0859
const jsQR = (() => { const module = { exports: {} }, exports = module.exports; const define = undefined; !function(o,e){"object"==typeof exports&&"object"==typeof module?module.exports=e():"function"==typeof define&&define.amd?define([],e):"object"==typeof exports?exports.jsQR=e():o.jsQR=e()}("undefined"!=typeof self?self:this,function(){return function(o){var e={};function r(t){if(e[t])return e[t].exports;var c=e[t]={i:t,l:!1,exports:{}};return o[t].call(c.exports,c,c.exports,r),c.l=!0,c.exports}return r.m=o,r.c=e,r.d=function(o,e,t){r.o(o,e)||Object.defineProperty(o,e,{configurable:!1,enumerable:!0,get:t})},r.n=function(o){var e=o&&o.__esModule?function(){return o.default}:function(){return o};return r.d(e,"a",e),e},r.o=function(o,e){return Object.prototype.hasOwnProperty.call(o,e)},r.p="",r(r.s=3)}([function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=function(){function o(o,e){this.width=e,this.height=o.length/e,this.data=o}return o.createEmpty=function(e,r){return new o(new Uint8ClampedArray(e*r),e)},o.prototype.get=function(o,e){return!(o<0||o>=this.width||e<0||e>=this.height)&&!!this.data[e*this.width+o]},o.prototype.set=function(o,e,r){this.data[e*this.width+o]=r?1:0},o.prototype.setRegion=function(o,e,r,t,c){for(var s=e;s<e+t;s++)for(var a=o;a<o+r;a++)this.set(a,s,!!c)},o}();e.BitMatrix=t},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(2);e.addOrSubtractGF=function(o,e){return o^e};var c=function(){function o(o,e,r){this.primitive=o,this.size=e,this.generatorBase=r,this.expTable=new Array(this.size),this.logTable=new Array(this.size);for(var c=1,s=0;s<this.size;s++)this.expTable[s]=c,(c*=2)>=this.size&&(c=(c^this.primitive)&this.size-1);for(s=0;s<this.size-1;s++)this.logTable[this.expTable[s]]=s;this.zero=new t.default(this,Uint8ClampedArray.from([0])),this.one=new t.default(this,Uint8ClampedArray.from([1]))}return o.prototype.multiply=function(o,e){return 0===o||0===e?0:this.expTable[(this.logTable[o]+this.logTable[e])%(this.size-1)]},o.prototype.inverse=function(o){if(0===o)throw new Error("Can't invert 0");return this.expTable[this.size-this.logTable[o]-1]},o.prototype.buildMonomial=function(o,e){if(o<0)throw new Error("Invalid monomial degree less than 0");if(0===e)return this.zero;var r=new Uint8ClampedArray(o+1);return r[0]=e,new t.default(this,r)},o.prototype.log=function(o){if(0===o)throw new Error("Can't take log(0)");return this.logTable[o]},o.prototype.exp=function(o){return this.expTable[o]},o}();e.default=c},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(1),c=function(){function o(o,e){if(0===e.length)throw new Error("No coefficients.");this.field=o;var r=e.length;if(r>1&&0===e[0]){for(var t=1;t<r&&0===e[t];)t++;if(t===r)this.coefficients=o.zero.coefficients;else{this.coefficients=new Uint8ClampedArray(r-t);for(var c=0;c<this.coefficients.length;c++)this.coefficients[c]=e[t+c]}}else this.coefficients=e}return o.prototype.degree=function(){return this.coefficients.length-1},o.prototype.isZero=function(){return 0===this.coefficients[0]},o.prototype.getCoefficient=function(o){return this.coefficients[this.coefficients.length-1-o]},o.prototype.addOrSubtract=function(e){var r;if(this.isZero())return e;if(e.isZero())return this;var c=this.coefficients,s=e.coefficients;c.length>s.length&&(c=(r=[s,c])[0],s=r[1]);for(var a=new Uint8ClampedArray(s.length),n=s.length-c.length,d=0;d<n;d++)a[d]=s[d];for(d=n;d<s.length;d++)a[d]=t.addOrSubtractGF(c[d-n],s[d]);return new o(this.field,a)},o.prototype.multiply=function(e){if(0===e)return this.field.zero;if(1===e)return this;for(var r=this.coefficients.length,t=new Uint8ClampedArray(r),c=0;c<r;c++)t[c]=this.field.multiply(this.coefficients[c],e);return new o(this.field,t)},o.prototype.multiplyPoly=function(e){if(this.isZero()||e.isZero())return this.field.zero;for(var r=this.coefficients,c=r.length,s=e.coefficients,a=s.length,n=new Uint8ClampedArray(c+a-1),d=0;d<c;d++)for(var l=r[d],i=0;i<a;i++)n[d+i]=t.addOrSubtractGF(n[d+i],this.field.multiply(l,s[i]));return new o(this.field,n)},o.prototype.multiplyByMonomial=function(e,r){if(e<0)throw new Error("Invalid degree less than 0");if(0===r)return this.field.zero;for(var t=this.coefficients.length,c=new Uint8ClampedArray(t+e),s=0;s<t;s++)c[s]=this.field.multiply(this.coefficients[s],r);return new o(this.field,c)},o.prototype.evaluateAt=function(o){var e=0;if(0===o)return this.getCoefficient(0);var r=this.coefficients.length;if(1===o)return this.coefficients.forEach(function(o){e=t.addOrSubtractGF(e,o)}),e;e=this.coefficients[0];for(var c=1;c<r;c++)e=t.addOrSubtractGF(this.field.multiply(o,e),this.coefficients[c]);return e},o}();e.default=c},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(4),c=r(5),s=r(11),a=r(12);function n(o){var e=a.locate(o);if(!e)return null;for(var r=0,t=e;r<t.length;r++){var n=t[r],d=s.extract(o,n),l=c.decode(d.matrix);if(l)return{binaryData:l.bytes,data:l.text,chunks:l.chunks,version:l.version,location:{topRightCorner:d.mappingFunction(n.dimension,0),topLeftCorner:d.mappingFunction(0,0),bottomRightCorner:d.mappingFunction(n.dimension,n.dimension),bottomLeftCorner:d.mappingFunction(0,n.dimension),topRightFinderPattern:n.topRight,topLeftFinderPattern:n.topLeft,bottomLeftFinderPattern:n.bottomLeft,bottomRightAlignmentPattern:n.alignmentPattern}}}return null}var d={inversionAttempts:"attemptBoth"};function l(o,e,r,c){void 0===c&&(c={});var s=d;Object.keys(s||{}).forEach(function(o){s[o]=c[o]||s[o]});var a="attemptBoth"===s.inversionAttempts||"invertFirst"===s.inversionAttempts,l="onlyInvert"===s.inversionAttempts||"invertFirst"===s.inversionAttempts,i=t.binarize(o,e,r,a),B=i.binarized,k=i.inverted,u=n(l?k:B);return u||"attemptBoth"!==s.inversionAttempts&&"invertFirst"!==s.inversionAttempts||(u=n(l?B:k)),u}l.default=l,e.default=l},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(0);function c(o,e,r){return o<e?e:o>r?r:o}var s=function(){function o(o,e){this.width=o,this.data=new Uint8ClampedArray(o*e)}return o.prototype.get=function(o,e){return this.data[e*this.width+o]},o.prototype.set=function(o,e,r){this.data[e*this.width+o]=r},o}();e.binarize=function(o,e,r,a){if(o.length!==e*r*4)throw new Error("Malformed data passed to binarizer.");for(var n=new s(e,r),d=0;d<e;d++)for(var l=0;l<r;l++){var i=o[4*(l*e+d)+0],B=o[4*(l*e+d)+1],k=o[4*(l*e+d)+2];n.set(d,l,.2126*i+.7152*B+.0722*k)}for(var u=Math.ceil(e/8),C=Math.ceil(r/8),m=new s(u,C),f=0;f<C;f++)for(var w=0;w<u;w++){var P=0,v=1/0,h=0;for(l=0;l<8;l++)for(d=0;d<8;d++){var y=n.get(8*w+d,8*f+l);P+=y,v=Math.min(v,y),h=Math.max(h,y)}var p=P/Math.pow(8,2);if(h-v<=24&&(p=v/2,f>0&&w>0)){var b=(m.get(w,f-1)+2*m.get(w-1,f)+m.get(w-1,f-1))/4;v<b&&(p=b)}m.set(w,f,p)}var g=t.BitMatrix.createEmpty(e,r),x=null;for(a&&(x=t.BitMatrix.createEmpty(e,r)),f=0;f<C;f++)for(w=0;w<u;w++){for(var M=c(w,2,u-3),L=c(f,2,C-3),N=(P=0,-2);N<=2;N++)for(var I=-2;I<=2;I++)P+=m.get(M+N,L+I);var O=P/25;for(N=0;N<8;N++)for(I=0;I<8;I++){d=8*w+N,l=8*f+I;var z=n.get(d,l);g.set(d,l,z<=O),a&&x.set(d,l,!(z<=O))}}return a?{binarized:g,inverted:x}:{binarized:g}}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(0),c=r(6),s=r(9),a=r(10);function n(o,e){for(var r=o^e,t=0;r;)t++,r&=r-1;return t}function d(o,e){return e<<1|o}var l=[{bits:21522,formatInfo:{errorCorrectionLevel:1,dataMask:0}},{bits:20773,formatInfo:{errorCorrectionLevel:1,dataMask:1}},{bits:24188,formatInfo:{errorCorrectionLevel:1,dataMask:2}},{bits:23371,formatInfo:{errorCorrectionLevel:1,dataMask:3}},{bits:17913,formatInfo:{errorCorrectionLevel:1,dataMask:4}},{bits:16590,formatInfo:{errorCorrectionLevel:1,dataMask:5}},{bits:20375,formatInfo:{errorCorrectionLevel:1,dataMask:6}},{bits:19104,formatInfo:{errorCorrectionLevel:1,dataMask:7}},{bits:30660,formatInfo:{errorCorrectionLevel:0,dataMask:0}},{bits:29427,formatInfo:{errorCorrectionLevel:0,dataMask:1}},{bits:32170,formatInfo:{errorCorrectionLevel:0,dataMask:2}},{bits:30877,formatInfo:{errorCorrectionLevel:0,dataMask:3}},{bits:26159,formatInfo:{errorCorrectionLevel:0,dataMask:4}},{bits:25368,formatInfo:{errorCorrectionLevel:0,dataMask:5}},{bits:27713,formatInfo:{errorCorrectionLevel:0,dataMask:6}},{bits:26998,formatInfo:{errorCorrectionLevel:0,dataMask:7}},{bits:5769,formatInfo:{errorCorrectionLevel:3,dataMask:0}},{bits:5054,formatInfo:{errorCorrectionLevel:3,dataMask:1}},{bits:7399,formatInfo:{errorCorrectionLevel:3,dataMask:2}},{bits:6608,formatInfo:{errorCorrectionLevel:3,dataMask:3}},{bits:1890,formatInfo:{errorCorrectionLevel:3,dataMask:4}},{bits:597,formatInfo:{errorCorrectionLevel:3,dataMask:5}},{bits:3340,formatInfo:{errorCorrectionLevel:3,dataMask:6}},{bits:2107,formatInfo:{errorCorrectionLevel:3,dataMask:7}},{bits:13663,formatInfo:{errorCorrectionLevel:2,dataMask:0}},{bits:12392,formatInfo:{errorCorrectionLevel:2,dataMask:1}},{bits:16177,formatInfo:{errorCorrectionLevel:2,dataMask:2}},{bits:14854,formatInfo:{errorCorrectionLevel:2,dataMask:3}},{bits:9396,formatInfo:{errorCorrectionLevel:2,dataMask:4}},{bits:8579,formatInfo:{errorCorrectionLevel:2,dataMask:5}},{bits:11994,formatInfo:{errorCorrectionLevel:2,dataMask:6}},{bits:11245,formatInfo:{errorCorrectionLevel:2,dataMask:7}}],i=[function(o){return(o.y+o.x)%2==0},function(o){return o.y%2==0},function(o){return o.x%3==0},function(o){return(o.y+o.x)%3==0},function(o){return(Math.floor(o.y/2)+Math.floor(o.x/3))%2==0},function(o){return o.x*o.y%2+o.x*o.y%3==0},function(o){return(o.y*o.x%2+o.y*o.x%3)%2==0},function(o){return((o.y+o.x)%2+o.y*o.x%3)%2==0}];function B(o,e,r){for(var c=i[r.dataMask],s=o.height,a=function(o){var e=17+4*o.versionNumber,r=t.BitMatrix.createEmpty(e,e);r.setRegion(0,0,9,9,!0),r.setRegion(e-8,0,8,9,!0),r.setRegion(0,e-8,9,8,!0);for(var c=0,s=o.alignmentPatternCenters;c<s.length;c++)for(var a=s[c],n=0,d=o.alignmentPatternCenters;n<d.length;n++){var l=d[n];6===a&&6===l||6===a&&l===e-7||a===e-7&&6===l||r.setRegion(a-2,l-2,5,5,!0)}return r.setRegion(6,9,1,e-17,!0),r.setRegion(9,6,e-17,1,!0),o.versionNumber>6&&(r.setRegion(e-11,0,3,6,!0),r.setRegion(0,e-11,6,3,!0)),r}(e),n=[],l=0,B=0,k=!0,u=s-1;u>0;u-=2){6===u&&u--;for(var C=0;C<s;C++)for(var m=k?s-1-C:C,f=0;f<2;f++){var w=u-f;if(!a.get(w,m)){B++;var P=o.get(w,m);c({y:m,x:w})&&(P=!P),l=d(P,l),8===B&&(n.push(l),B=0,l=0)}}k=!k}return n}function k(o){var e=function(o){var e=o.height,r=Math.floor((e-17)/4);if(r<=6)return a.VERSIONS[r-1];for(var t=0,c=5;c>=0;c--)for(var s=e-9;s>=e-11;s--)t=d(o.get(s,c),t);var l=0;for(s=5;s>=0;s--)for(c=e-9;c>=e-11;c--)l=d(o.get(s,c),l);for(var i,B=1/0,k=0,u=a.VERSIONS;k<u.length;k++){var C=u[k];if(C.infoBits===t||C.infoBits===l)return C;var m=n(t,C.infoBits);m<B&&(i=C,B=m),(m=n(l,C.infoBits))<B&&(i=C,B=m)}return B<=3?i:void 0}(o);if(!e)return null;var r=function(o){for(var e=0,r=0;r<=8;r++)6!==r&&(e=d(o.get(r,8),e));for(var t=7;t>=0;t--)6!==t&&(e=d(o.get(8,t),e));var c=o.height,s=0;for(t=c-1;t>=c-7;t--)s=d(o.get(8,t),s);for(r=c-8;r<c;r++)s=d(o.get(r,8),s);for(var a=1/0,i=null,B=0,k=l;B<k.length;B++){var u=k[B],C=u.bits,m=u.formatInfo;if(C===e||C===s)return m;var f=n(e,C);f<a&&(i=m,a=f),e!==s&&(f=n(s,C))<a&&(i=m,a=f)}return a<=3?i:null}(o);if(!r)return null;var t=function(o,e,r){var t=e.errorCorrectionLevels[r],c=[],s=0;if(t.ecBlocks.forEach(function(o){for(var e=0;e<o.numBlocks;e++)c.push({numDataCodewords:o.dataCodewordsPerBlock,codewords:[]}),s+=o.dataCodewordsPerBlock+t.ecCodewordsPerBlock}),o.length<s)return null;o=o.slice(0,s);for(var a=t.ecBlocks[0].dataCodewordsPerBlock,n=0;n<a;n++)for(var d=0,l=c;d<l.length;d++)l[d].codewords.push(o.shift());if(t.ecBlocks.length>1){var i=t.ecBlocks[0].numBlocks,B=t.ecBlocks[1].numBlocks;for(n=0;n<B;n++)c[i+n].codewords.push(o.shift())}for(;o.length>0;)for(var k=0,u=c;k<u.length;k++)u[k].codewords.push(o.shift());return c}(B(o,e,r),e,r.errorCorrectionLevel);if(!t)return null;for(var i=t.reduce(function(o,e){return o+e.numDataCodewords},0),k=new Uint8ClampedArray(i),u=0,C=0,m=t;C<m.length;C++){var f=m[C],w=s.decode(f.codewords,f.codewords.length-f.numDataCodewords);if(!w)return null;for(var P=0;P<f.numDataCodewords;P++)k[u++]=w[P]}try{return c.decode(k,e.versionNumber)}catch(o){return null}}e.decode=function(o){if(null==o)return null;var e=k(o);if(e)return e;for(var r=0;r<o.width;r++)for(var t=r+1;t<o.height;t++)o.get(r,t)!==o.get(t,r)&&(o.set(r,t,!o.get(r,t)),o.set(t,r,!o.get(t,r)));return k(o)}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t,c,s=r(7),a=r(8);function n(o,e){for(var r=[],t="",c=[10,12,14][e],s=o.readBits(c);s>=3;){if((l=o.readBits(10))>=1e3)throw new Error("Invalid numeric value above 999");var a=Math.floor(l/100),n=Math.floor(l/10)%10,d=l%10;r.push(48+a,48+n,48+d),t+=a.toString()+n.toString()+d.toString(),s-=3}if(2===s){if((l=o.readBits(7))>=100)throw new Error("Invalid numeric value above 99");a=Math.floor(l/10),n=l%10;r.push(48+a,48+n),t+=a.toString()+n.toString()}else if(1===s){var l;if((l=o.readBits(4))>=10)throw new Error("Invalid numeric value above 9");r.push(48+l),t+=l.toString()}return{bytes:r,text:t}}!function(o){o.Numeric="numeric",o.Alphanumeric="alphanumeric",o.Byte="byte",o.Kanji="kanji",o.ECI="eci"}(t=e.Mode||(e.Mode={})),function(o){o[o.Terminator=0]="Terminator",o[o.Numeric=1]="Numeric",o[o.Alphanumeric=2]="Alphanumeric",o[o.Byte=4]="Byte",o[o.Kanji=8]="Kanji",o[o.ECI=7]="ECI"}(c||(c={}));var d=["0","1","2","3","4","5","6","7","8","9","A","B","C","D","E","F","G","H","I","J","K","L","M","N","O","P","Q","R","S","T","U","V","W","X","Y","Z"," ","$","%","*","+","-",".","/",":"];function l(o,e){for(var r=[],t="",c=[9,11,13][e],s=o.readBits(c);s>=2;){var a=o.readBits(11),n=Math.floor(a/45),l=a%45;r.push(d[n].charCodeAt(0),d[l].charCodeAt(0)),t+=d[n]+d[l],s-=2}if(1===s){n=o.readBits(6);r.push(d[n].charCodeAt(0)),t+=d[n]}return{bytes:r,text:t}}function i(o,e){for(var r=[],t="",c=[8,16,16][e],s=o.readBits(c),a=0;a<s;a++){var n=o.readBits(8);r.push(n)}try{t+=decodeURIComponent(r.map(function(o){return"%"+("0"+o.toString(16)).substr(-2)}).join(""))}catch(o){}return{bytes:r,text:t}}function B(o,e){for(var r=[],t="",c=[8,10,12][e],s=o.readBits(c),n=0;n<s;n++){var d=o.readBits(13),l=Math.floor(d/192)<<8|d%192;l+=l<7936?33088:49472,r.push(l>>8,255&l),t+=String.fromCharCode(a.shiftJISTable[l])}return{bytes:r,text:t}}e.decode=function(o,e){for(var r,a,d,k,u=new s.BitStream(o),C=e<=9?0:e<=26?1:2,m={text:"",bytes:[],chunks:[],version:e};u.available()>=4;){var f=u.readBits(4);if(f===c.Terminator)return m;if(f===c.ECI)0===u.readBits(1)?m.chunks.push({type:t.ECI,assignmentNumber:u.readBits(7)}):0===u.readBits(1)?m.chunks.push({type:t.ECI,assignmentNumber:u.readBits(14)}):0===u.readBits(1)?m.chunks.push({type:t.ECI,assignmentNumber:u.readBits(21)}):m.chunks.push({type:t.ECI,assignmentNumber:-1});else if(f===c.Numeric){var w=n(u,C);m.text+=w.text,(r=m.bytes).push.apply(r,w.bytes),m.chunks.push({type:t.Numeric,text:w.text})}else if(f===c.Alphanumeric){var P=l(u,C);m.text+=P.text,(a=m.bytes).push.apply(a,P.bytes),m.chunks.push({type:t.Alphanumeric,text:P.text})}else if(f===c.Byte){var v=i(u,C);m.text+=v.text,(d=m.bytes).push.apply(d,v.bytes),m.chunks.push({type:t.Byte,bytes:v.bytes,text:v.text})}else if(f===c.Kanji){var h=B(u,C);m.text+=h.text,(k=m.bytes).push.apply(k,h.bytes),m.chunks.push({type:t.Kanji,bytes:h.bytes,text:h.text})}}if(0===u.available()||0===u.readBits(u.available()))return m}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=function(){function o(o){this.byteOffset=0,this.bitOffset=0,this.bytes=o}return o.prototype.readBits=function(o){if(o<1||o>32||o>this.available())throw new Error("Cannot read "+o.toString()+" bits");var e=0;if(this.bitOffset>0){var r=8-this.bitOffset,t=o<r?o:r,c=255>>8-t<<(s=r-t);e=(this.bytes[this.byteOffset]&c)>>s,o-=t,this.bitOffset+=t,8===this.bitOffset&&(this.bitOffset=0,this.byteOffset++)}if(o>0){for(;o>=8;)e=e<<8|255&this.bytes[this.byteOffset],this.byteOffset++,o-=8;if(o>0){var s;c=255>>(s=8-o)<<s;e=e<<o|(this.bytes[this.byteOffset]&c)>>s,this.bitOffset+=o}}return e},o.prototype.available=function(){return 8*(this.bytes.length-this.byteOffset)-this.bitOffset},o}();e.BitStream=t},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0}),e.shiftJISTable={32:32,33:33,34:34,35:35,36:36,37:37,38:38,39:39,40:40,41:41,42:42,43:43,44:44,45:45,46:46,47:47,48:48,49:49,50:50,51:51,52:52,53:53,54:54,55:55,56:56,57:57,58:58,59:59,60:60,61:61,62:62,63:63,64:64,65:65,66:66,67:67,68:68,69:69,70:70,71:71,72:72,73:73,74:74,75:75,76:76,77:77,78:78,79:79,80:80,81:81,82:82,83:83,84:84,85:85,86:86,87:87,88:88,89:89,90:90,91:91,92:165,93:93,94:94,95:95,96:96,97:97,98:98,99:99,100:100,101:101,102:102,103:103,104:104,105:105,106:106,107:107,108:108,109:109,110:110,111:111,112:112,113:113,114:114,115:115,116:116,117:117,118:118,119:119,120:120,121:121,122:122,123:123,124:124,125:125,126:8254,33088:12288,33089:12289,33090:12290,33091:65292,33092:65294,33093:12539,33094:65306,33095:65307,33096:65311,33097:65281,33098:12443,33099:12444,33100:180,33101:65344,33102:168,33103:65342,33104:65507,33105:65343,33106:12541,33107:12542,33108:12445,33109:12446,33110:12291,33111:20189,33112:12293,33113:12294,33114:12295,33115:12540,33116:8213,33117:8208,33118:65295,33119:92,33120:12316,33121:8214,33122:65372,33123:8230,33124:8229,33125:8216,33126:8217,33127:8220,33128:8221,33129:65288,33130:65289,33131:12308,33132:12309,33133:65339,33134:65341,33135:65371,33136:65373,33137:12296,33138:12297,33139:12298,33140:12299,33141:12300,33142:12301,33143:12302,33144:12303,33145:12304,33146:12305,33147:65291,33148:8722,33149:177,33150:215,33152:247,33153:65309,33154:8800,33155:65308,33156:65310,33157:8806,33158:8807,33159:8734,33160:8756,33161:9794,33162:9792,33163:176,33164:8242,33165:8243,33166:8451,33167:65509,33168:65284,33169:162,33170:163,33171:65285,33172:65283,33173:65286,33174:65290,33175:65312,33176:167,33177:9734,33178:9733,33179:9675,33180:9679,33181:9678,33182:9671,33183:9670,33184:9633,33185:9632,33186:9651,33187:9650,33188:9661,33189:9660,33190:8251,33191:12306,33192:8594,33193:8592,33194:8593,33195:8595,33196:12307,33208:8712,33209:8715,33210:8838,33211:8839,33212:8834,33213:8835,33214:8746,33215:8745,33224:8743,33225:8744,33226:172,33227:8658,33228:8660,33229:8704,33230:8707,33242:8736,33243:8869,33244:8978,33245:8706,33246:8711,33247:8801,33248:8786,33249:8810,33250:8811,33251:8730,33252:8765,33253:8733,33254:8757,33255:8747,33256:8748,33264:8491,33265:8240,33266:9839,33267:9837,33268:9834,33269:8224,33270:8225,33271:182,33276:9711,33359:65296,33360:65297,33361:65298,33362:65299,33363:65300,33364:65301,33365:65302,33366:65303,33367:65304,33368:65305,33376:65313,33377:65314,33378:65315,33379:65316,33380:65317,33381:65318,33382:65319,33383:65320,33384:65321,33385:65322,33386:65323,33387:65324,33388:65325,33389:65326,33390:65327,33391:65328,33392:65329,33393:65330,33394:65331,33395:65332,33396:65333,33397:65334,33398:65335,33399:65336,33400:65337,33401:65338,33409:65345,33410:65346,33411:65347,33412:65348,33413:65349,33414:65350,33415:65351,33416:65352,33417:65353,33418:65354,33419:65355,33420:65356,33421:65357,33422:65358,33423:65359,33424:65360,33425:65361,33426:65362,33427:65363,33428:65364,33429:65365,33430:65366,33431:65367,33432:65368,33433:65369,33434:65370,33439:12353,33440:12354,33441:12355,33442:12356,33443:12357,33444:12358,33445:12359,33446:12360,33447:12361,33448:12362,33449:12363,33450:12364,33451:12365,33452:12366,33453:12367,33454:12368,33455:12369,33456:12370,33457:12371,33458:12372,33459:12373,33460:12374,33461:12375,33462:12376,33463:12377,33464:12378,33465:12379,33466:12380,33467:12381,33468:12382,33469:12383,33470:12384,33471:12385,33472:12386,33473:12387,33474:12388,33475:12389,33476:12390,33477:12391,33478:12392,33479:12393,33480:12394,33481:12395,33482:12396,33483:12397,33484:12398,33485:12399,33486:12400,33487:12401,33488:12402,33489:12403,33490:12404,33491:12405,33492:12406,33493:12407,33494:12408,33495:12409,33496:12410,33497:12411,33498:12412,33499:12413,33500:12414,33501:12415,33502:12416,33503:12417,33504:12418,33505:12419,33506:12420,33507:12421,33508:12422,33509:12423,33510:12424,33511:12425,33512:12426,33513:12427,33514:12428,33515:12429,33516:12430,33517:12431,33518:12432,33519:12433,33520:12434,33521:12435,33600:12449,33601:12450,33602:12451,33603:12452,33604:12453,33605:12454,33606:12455,33607:12456,33608:12457,33609:12458,33610:12459,33611:12460,33612:12461,33613:12462,33614:12463,33615:12464,33616:12465,33617:12466,33618:12467,33619:12468,33620:12469,33621:12470,33622:12471,33623:12472,33624:12473,33625:12474,33626:12475,33627:12476,33628:12477,33629:12478,33630:12479,33631:12480,33632:12481,33633:12482,33634:12483,33635:12484,33636:12485,33637:12486,33638:12487,33639:12488,33640:12489,33641:12490,33642:12491,33643:12492,33644:12493,33645:12494,33646:12495,33647:12496,33648:12497,33649:12498,33650:12499,33651:12500,33652:12501,33653:12502,33654:12503,33655:12504,33656:12505,33657:12506,33658:12507,33659:12508,33660:12509,33661:12510,33662:12511,33664:12512,33665:12513,33666:12514,33667:12515,33668:12516,33669:12517,33670:12518,33671:12519,33672:12520,33673:12521,33674:12522,33675:12523,33676:12524,33677:12525,33678:12526,33679:12527,33680:12528,33681:12529,33682:12530,33683:12531,33684:12532,33685:12533,33686:12534,33695:913,33696:914,33697:915,33698:916,33699:917,33700:918,33701:919,33702:920,33703:921,33704:922,33705:923,33706:924,33707:925,33708:926,33709:927,33710:928,33711:929,33712:931,33713:932,33714:933,33715:934,33716:935,33717:936,33718:937,33727:945,33728:946,33729:947,33730:948,33731:949,33732:950,33733:951,33734:952,33735:953,33736:954,33737:955,33738:956,33739:957,33740:958,33741:959,33742:960,33743:961,33744:963,33745:964,33746:965,33747:966,33748:967,33749:968,33750:969,33856:1040,33857:1041,33858:1042,33859:1043,33860:1044,33861:1045,33862:1025,33863:1046,33864:1047,33865:1048,33866:1049,33867:1050,33868:1051,33869:1052,33870:1053,33871:1054,33872:1055,33873:1056,33874:1057,33875:1058,33876:1059,33877:1060,33878:1061,33879:1062,33880:1063,33881:1064,33882:1065,33883:1066,33884:1067,33885:1068,33886:1069,33887:1070,33888:1071,33904:1072,33905:1073,33906:1074,33907:1075,33908:1076,33909:1077,33910:1105,33911:1078,33912:1079,33913:1080,33914:1081,33915:1082,33916:1083,33917:1084,33918:1085,33920:1086,33921:1087,33922:1088,33923:1089,33924:1090,33925:1091,33926:1092,33927:1093,33928:1094,33929:1095,33930:1096,33931:1097,33932:1098,33933:1099,33934:1100,33935:1101,33936:1102,33937:1103,33951:9472,33952:9474,33953:9484,33954:9488,33955:9496,33956:9492,33957:9500,33958:9516,33959:9508,33960:9524,33961:9532,33962:9473,33963:9475,33964:9487,33965:9491,33966:9499,33967:9495,33968:9507,33969:9523,33970:9515,33971:9531,33972:9547,33973:9504,33974:9519,33975:9512,33976:9527,33977:9535,33978:9501,33979:9520,33980:9509,33981:9528,33982:9538,34975:20124,34976:21782,34977:23043,34978:38463,34979:21696,34980:24859,34981:25384,34982:23030,34983:36898,34984:33909,34985:33564,34986:31312,34987:24746,34988:25569,34989:28197,34990:26093,34991:33894,34992:33446,34993:39925,34994:26771,34995:22311,34996:26017,34997:25201,34998:23451,34999:22992,35e3:34427,35001:39156,35002:32098,35003:32190,35004:39822,35005:25110,35006:31903,35007:34999,35008:23433,35009:24245,35010:25353,35011:26263,35012:26696,35013:38343,35014:38797,35015:26447,35016:20197,35017:20234,35018:20301,35019:20381,35020:20553,35021:22258,35022:22839,35023:22996,35024:23041,35025:23561,35026:24799,35027:24847,35028:24944,35029:26131,35030:26885,35031:28858,35032:30031,35033:30064,35034:31227,35035:32173,35036:32239,35037:32963,35038:33806,35039:34915,35040:35586,35041:36949,35042:36986,35043:21307,35044:20117,35045:20133,35046:22495,35047:32946,35048:37057,35049:30959,35050:19968,35051:22769,35052:28322,35053:36920,35054:31282,35055:33576,35056:33419,35057:39983,35058:20801,35059:21360,35060:21693,35061:21729,35062:22240,35063:23035,35064:24341,35065:39154,35066:28139,35067:32996,35068:34093,35136:38498,35137:38512,35138:38560,35139:38907,35140:21515,35141:21491,35142:23431,35143:28879,35144:32701,35145:36802,35146:38632,35147:21359,35148:40284,35149:31418,35150:19985,35151:30867,35152:33276,35153:28198,35154:22040,35155:21764,35156:27421,35157:34074,35158:39995,35159:23013,35160:21417,35161:28006,35162:29916,35163:38287,35164:22082,35165:20113,35166:36939,35167:38642,35168:33615,35169:39180,35170:21473,35171:21942,35172:23344,35173:24433,35174:26144,35175:26355,35176:26628,35177:27704,35178:27891,35179:27945,35180:29787,35181:30408,35182:31310,35183:38964,35184:33521,35185:34907,35186:35424,35187:37613,35188:28082,35189:30123,35190:30410,35191:39365,35192:24742,35193:35585,35194:36234,35195:38322,35196:27022,35197:21421,35198:20870,35200:22290,35201:22576,35202:22852,35203:23476,35204:24310,35205:24616,35206:25513,35207:25588,35208:27839,35209:28436,35210:28814,35211:28948,35212:29017,35213:29141,35214:29503,35215:32257,35216:33398,35217:33489,35218:34199,35219:36960,35220:37467,35221:40219,35222:22633,35223:26044,35224:27738,35225:29989,35226:20985,35227:22830,35228:22885,35229:24448,35230:24540,35231:25276,35232:26106,35233:27178,35234:27431,35235:27572,35236:29579,35237:32705,35238:35158,35239:40236,35240:40206,35241:40644,35242:23713,35243:27798,35244:33659,35245:20740,35246:23627,35247:25014,35248:33222,35249:26742,35250:29281,35251:20057,35252:20474,35253:21368,35254:24681,35255:28201,35256:31311,35257:38899,35258:19979,35259:21270,35260:20206,35261:20309,35262:20285,35263:20385,35264:20339,35265:21152,35266:21487,35267:22025,35268:22799,35269:23233,35270:23478,35271:23521,35272:31185,35273:26247,35274:26524,35275:26550,35276:27468,35277:27827,35278:28779,35279:29634,35280:31117,35281:31166,35282:31292,35283:31623,35284:33457,35285:33499,35286:33540,35287:33655,35288:33775,35289:33747,35290:34662,35291:35506,35292:22057,35293:36008,35294:36838,35295:36942,35296:38686,35297:34442,35298:20420,35299:23784,35300:25105,35301:29273,35302:30011,35303:33253,35304:33469,35305:34558,35306:36032,35307:38597,35308:39187,35309:39381,35310:20171,35311:20250,35312:35299,35313:22238,35314:22602,35315:22730,35316:24315,35317:24555,35318:24618,35319:24724,35320:24674,35321:25040,35322:25106,35323:25296,35324:25913,35392:39745,35393:26214,35394:26800,35395:28023,35396:28784,35397:30028,35398:30342,35399:32117,35400:33445,35401:34809,35402:38283,35403:38542,35404:35997,35405:20977,35406:21182,35407:22806,35408:21683,35409:23475,35410:23830,35411:24936,35412:27010,35413:28079,35414:30861,35415:33995,35416:34903,35417:35442,35418:37799,35419:39608,35420:28012,35421:39336,35422:34521,35423:22435,35424:26623,35425:34510,35426:37390,35427:21123,35428:22151,35429:21508,35430:24275,35431:25313,35432:25785,35433:26684,35434:26680,35435:27579,35436:29554,35437:30906,35438:31339,35439:35226,35440:35282,35441:36203,35442:36611,35443:37101,35444:38307,35445:38548,35446:38761,35447:23398,35448:23731,35449:27005,35450:38989,35451:38990,35452:25499,35453:31520,35454:27179,35456:27263,35457:26806,35458:39949,35459:28511,35460:21106,35461:21917,35462:24688,35463:25324,35464:27963,35465:28167,35466:28369,35467:33883,35468:35088,35469:36676,35470:19988,35471:39993,35472:21494,35473:26907,35474:27194,35475:38788,35476:26666,35477:20828,35478:31427,35479:33970,35480:37340,35481:37772,35482:22107,35483:40232,35484:26658,35485:33541,35486:33841,35487:31909,35488:21e3,35489:33477,35490:29926,35491:20094,35492:20355,35493:20896,35494:23506,35495:21002,35496:21208,35497:21223,35498:24059,35499:21914,35500:22570,35501:23014,35502:23436,35503:23448,35504:23515,35505:24178,35506:24185,35507:24739,35508:24863,35509:24931,35510:25022,35511:25563,35512:25954,35513:26577,35514:26707,35515:26874,35516:27454,35517:27475,35518:27735,35519:28450,35520:28567,35521:28485,35522:29872,35523:29976,35524:30435,35525:30475,35526:31487,35527:31649,35528:31777,35529:32233,35530:32566,35531:32752,35532:32925,35533:33382,35534:33694,35535:35251,35536:35532,35537:36011,35538:36996,35539:37969,35540:38291,35541:38289,35542:38306,35543:38501,35544:38867,35545:39208,35546:33304,35547:20024,35548:21547,35549:23736,35550:24012,35551:29609,35552:30284,35553:30524,35554:23721,35555:32747,35556:36107,35557:38593,35558:38929,35559:38996,35560:39e3,35561:20225,35562:20238,35563:21361,35564:21916,35565:22120,35566:22522,35567:22855,35568:23305,35569:23492,35570:23696,35571:24076,35572:24190,35573:24524,35574:25582,35575:26426,35576:26071,35577:26082,35578:26399,35579:26827,35580:26820,35648:27231,35649:24112,35650:27589,35651:27671,35652:27773,35653:30079,35654:31048,35655:23395,35656:31232,35657:32e3,35658:24509,35659:35215,35660:35352,35661:36020,35662:36215,35663:36556,35664:36637,35665:39138,35666:39438,35667:39740,35668:20096,35669:20605,35670:20736,35671:22931,35672:23452,35673:25135,35674:25216,35675:25836,35676:27450,35677:29344,35678:30097,35679:31047,35680:32681,35681:34811,35682:35516,35683:35696,35684:25516,35685:33738,35686:38816,35687:21513,35688:21507,35689:21931,35690:26708,35691:27224,35692:35440,35693:30759,35694:26485,35695:40653,35696:21364,35697:23458,35698:33050,35699:34384,35700:36870,35701:19992,35702:20037,35703:20167,35704:20241,35705:21450,35706:21560,35707:23470,35708:24339,35709:24613,35710:25937,35712:26429,35713:27714,35714:27762,35715:27875,35716:28792,35717:29699,35718:31350,35719:31406,35720:31496,35721:32026,35722:31998,35723:32102,35724:26087,35725:29275,35726:21435,35727:23621,35728:24040,35729:25298,35730:25312,35731:25369,35732:28192,35733:34394,35734:35377,35735:36317,35736:37624,35737:28417,35738:31142,35739:39770,35740:20136,35741:20139,35742:20140,35743:20379,35744:20384,35745:20689,35746:20807,35747:31478,35748:20849,35749:20982,35750:21332,35751:21281,35752:21375,35753:21483,35754:21932,35755:22659,35756:23777,35757:24375,35758:24394,35759:24623,35760:24656,35761:24685,35762:25375,35763:25945,35764:27211,35765:27841,35766:29378,35767:29421,35768:30703,35769:33016,35770:33029,35771:33288,35772:34126,35773:37111,35774:37857,35775:38911,35776:39255,35777:39514,35778:20208,35779:20957,35780:23597,35781:26241,35782:26989,35783:23616,35784:26354,35785:26997,35786:29577,35787:26704,35788:31873,35789:20677,35790:21220,35791:22343,35792:24062,35793:37670,35794:26020,35795:27427,35796:27453,35797:29748,35798:31105,35799:31165,35800:31563,35801:32202,35802:33465,35803:33740,35804:34943,35805:35167,35806:35641,35807:36817,35808:37329,35809:21535,35810:37504,35811:20061,35812:20534,35813:21477,35814:21306,35815:29399,35816:29590,35817:30697,35818:33510,35819:36527,35820:39366,35821:39368,35822:39378,35823:20855,35824:24858,35825:34398,35826:21936,35827:31354,35828:20598,35829:23507,35830:36935,35831:38533,35832:20018,35833:27355,35834:37351,35835:23633,35836:23624,35904:25496,35905:31391,35906:27795,35907:38772,35908:36705,35909:31402,35910:29066,35911:38536,35912:31874,35913:26647,35914:32368,35915:26705,35916:37740,35917:21234,35918:21531,35919:34219,35920:35347,35921:32676,35922:36557,35923:37089,35924:21350,35925:34952,35926:31041,35927:20418,35928:20670,35929:21009,35930:20804,35931:21843,35932:22317,35933:29674,35934:22411,35935:22865,35936:24418,35937:24452,35938:24693,35939:24950,35940:24935,35941:25001,35942:25522,35943:25658,35944:25964,35945:26223,35946:26690,35947:28179,35948:30054,35949:31293,35950:31995,35951:32076,35952:32153,35953:32331,35954:32619,35955:33550,35956:33610,35957:34509,35958:35336,35959:35427,35960:35686,35961:36605,35962:38938,35963:40335,35964:33464,35965:36814,35966:39912,35968:21127,35969:25119,35970:25731,35971:28608,35972:38553,35973:26689,35974:20625,35975:27424,35976:27770,35977:28500,35978:31348,35979:32080,35980:34880,35981:35363,35982:26376,35983:20214,35984:20537,35985:20518,35986:20581,35987:20860,35988:21048,35989:21091,35990:21927,35991:22287,35992:22533,35993:23244,35994:24314,35995:25010,35996:25080,35997:25331,35998:25458,35999:26908,36e3:27177,36001:29309,36002:29356,36003:29486,36004:30740,36005:30831,36006:32121,36007:30476,36008:32937,36009:35211,36010:35609,36011:36066,36012:36562,36013:36963,36014:37749,36015:38522,36016:38997,36017:39443,36018:40568,36019:20803,36020:21407,36021:21427,36022:24187,36023:24358,36024:28187,36025:28304,36026:29572,36027:29694,36028:32067,36029:33335,36030:35328,36031:35578,36032:38480,36033:20046,36034:20491,36035:21476,36036:21628,36037:22266,36038:22993,36039:23396,36040:24049,36041:24235,36042:24359,36043:25144,36044:25925,36045:26543,36046:28246,36047:29392,36048:31946,36049:34996,36050:32929,36051:32993,36052:33776,36053:34382,36054:35463,36055:36328,36056:37431,36057:38599,36058:39015,36059:40723,36060:20116,36061:20114,36062:20237,36063:21320,36064:21577,36065:21566,36066:23087,36067:24460,36068:24481,36069:24735,36070:26791,36071:27278,36072:29786,36073:30849,36074:35486,36075:35492,36076:35703,36077:37264,36078:20062,36079:39881,36080:20132,36081:20348,36082:20399,36083:20505,36084:20502,36085:20809,36086:20844,36087:21151,36088:21177,36089:21246,36090:21402,36091:21475,36092:21521,36160:21518,36161:21897,36162:22353,36163:22434,36164:22909,36165:23380,36166:23389,36167:23439,36168:24037,36169:24039,36170:24055,36171:24184,36172:24195,36173:24218,36174:24247,36175:24344,36176:24658,36177:24908,36178:25239,36179:25304,36180:25511,36181:25915,36182:26114,36183:26179,36184:26356,36185:26477,36186:26657,36187:26775,36188:27083,36189:27743,36190:27946,36191:28009,36192:28207,36193:28317,36194:30002,36195:30343,36196:30828,36197:31295,36198:31968,36199:32005,36200:32024,36201:32094,36202:32177,36203:32789,36204:32771,36205:32943,36206:32945,36207:33108,36208:33167,36209:33322,36210:33618,36211:34892,36212:34913,36213:35611,36214:36002,36215:36092,36216:37066,36217:37237,36218:37489,36219:30783,36220:37628,36221:38308,36222:38477,36224:38917,36225:39321,36226:39640,36227:40251,36228:21083,36229:21163,36230:21495,36231:21512,36232:22741,36233:25335,36234:28640,36235:35946,36236:36703,36237:40633,36238:20811,36239:21051,36240:21578,36241:22269,36242:31296,36243:37239,36244:40288,36245:40658,36246:29508,36247:28425,36248:33136,36249:29969,36250:24573,36251:24794,36252:39592,36253:29403,36254:36796,36255:27492,36256:38915,36257:20170,36258:22256,36259:22372,36260:22718,36261:23130,36262:24680,36263:25031,36264:26127,36265:26118,36266:26681,36267:26801,36268:28151,36269:30165,36270:32058,36271:33390,36272:39746,36273:20123,36274:20304,36275:21449,36276:21766,36277:23919,36278:24038,36279:24046,36280:26619,36281:27801,36282:29811,36283:30722,36284:35408,36285:37782,36286:35039,36287:22352,36288:24231,36289:25387,36290:20661,36291:20652,36292:20877,36293:26368,36294:21705,36295:22622,36296:22971,36297:23472,36298:24425,36299:25165,36300:25505,36301:26685,36302:27507,36303:28168,36304:28797,36305:37319,36306:29312,36307:30741,36308:30758,36309:31085,36310:25998,36311:32048,36312:33756,36313:35009,36314:36617,36315:38555,36316:21092,36317:22312,36318:26448,36319:32618,36320:36001,36321:20916,36322:22338,36323:38442,36324:22586,36325:27018,36326:32948,36327:21682,36328:23822,36329:22524,36330:30869,36331:40442,36332:20316,36333:21066,36334:21643,36335:25662,36336:26152,36337:26388,36338:26613,36339:31364,36340:31574,36341:32034,36342:37679,36343:26716,36344:39853,36345:31545,36346:21273,36347:20874,36348:21047,36416:23519,36417:25334,36418:25774,36419:25830,36420:26413,36421:27578,36422:34217,36423:38609,36424:30352,36425:39894,36426:25420,36427:37638,36428:39851,36429:30399,36430:26194,36431:19977,36432:20632,36433:21442,36434:23665,36435:24808,36436:25746,36437:25955,36438:26719,36439:29158,36440:29642,36441:29987,36442:31639,36443:32386,36444:34453,36445:35715,36446:36059,36447:37240,36448:39184,36449:26028,36450:26283,36451:27531,36452:20181,36453:20180,36454:20282,36455:20351,36456:21050,36457:21496,36458:21490,36459:21987,36460:22235,36461:22763,36462:22987,36463:22985,36464:23039,36465:23376,36466:23629,36467:24066,36468:24107,36469:24535,36470:24605,36471:25351,36472:25903,36473:23388,36474:26031,36475:26045,36476:26088,36477:26525,36478:27490,36480:27515,36481:27663,36482:29509,36483:31049,36484:31169,36485:31992,36486:32025,36487:32043,36488:32930,36489:33026,36490:33267,36491:35222,36492:35422,36493:35433,36494:35430,36495:35468,36496:35566,36497:36039,36498:36060,36499:38604,36500:39164,36501:27503,36502:20107,36503:20284,36504:20365,36505:20816,36506:23383,36507:23546,36508:24904,36509:25345,36510:26178,36511:27425,36512:28363,36513:27835,36514:29246,36515:29885,36516:30164,36517:30913,36518:31034,36519:32780,36520:32819,36521:33258,36522:33940,36523:36766,36524:27728,36525:40575,36526:24335,36527:35672,36528:40235,36529:31482,36530:36600,36531:23437,36532:38635,36533:19971,36534:21489,36535:22519,36536:22833,36537:23241,36538:23460,36539:24713,36540:28287,36541:28422,36542:30142,36543:36074,36544:23455,36545:34048,36546:31712,36547:20594,36548:26612,36549:33437,36550:23649,36551:34122,36552:32286,36553:33294,36554:20889,36555:23556,36556:25448,36557:36198,36558:26012,36559:29038,36560:31038,36561:32023,36562:32773,36563:35613,36564:36554,36565:36974,36566:34503,36567:37034,36568:20511,36569:21242,36570:23610,36571:26451,36572:28796,36573:29237,36574:37196,36575:37320,36576:37675,36577:33509,36578:23490,36579:24369,36580:24825,36581:20027,36582:21462,36583:23432,36584:25163,36585:26417,36586:27530,36587:29417,36588:29664,36589:31278,36590:33131,36591:36259,36592:37202,36593:39318,36594:20754,36595:21463,36596:21610,36597:23551,36598:25480,36599:27193,36600:32172,36601:38656,36602:22234,36603:21454,36604:21608,36672:23447,36673:23601,36674:24030,36675:20462,36676:24833,36677:25342,36678:27954,36679:31168,36680:31179,36681:32066,36682:32333,36683:32722,36684:33261,36685:33311,36686:33936,36687:34886,36688:35186,36689:35728,36690:36468,36691:36655,36692:36913,36693:37195,36694:37228,36695:38598,36696:37276,36697:20160,36698:20303,36699:20805,36700:21313,36701:24467,36702:25102,36703:26580,36704:27713,36705:28171,36706:29539,36707:32294,36708:37325,36709:37507,36710:21460,36711:22809,36712:23487,36713:28113,36714:31069,36715:32302,36716:31899,36717:22654,36718:29087,36719:20986,36720:34899,36721:36848,36722:20426,36723:23803,36724:26149,36725:30636,36726:31459,36727:33308,36728:39423,36729:20934,36730:24490,36731:26092,36732:26991,36733:27529,36734:28147,36736:28310,36737:28516,36738:30462,36739:32020,36740:24033,36741:36981,36742:37255,36743:38918,36744:20966,36745:21021,36746:25152,36747:26257,36748:26329,36749:28186,36750:24246,36751:32210,36752:32626,36753:26360,36754:34223,36755:34295,36756:35576,36757:21161,36758:21465,36759:22899,36760:24207,36761:24464,36762:24661,36763:37604,36764:38500,36765:20663,36766:20767,36767:21213,36768:21280,36769:21319,36770:21484,36771:21736,36772:21830,36773:21809,36774:22039,36775:22888,36776:22974,36777:23100,36778:23477,36779:23558,36780:23567,36781:23569,36782:23578,36783:24196,36784:24202,36785:24288,36786:24432,36787:25215,36788:25220,36789:25307,36790:25484,36791:25463,36792:26119,36793:26124,36794:26157,36795:26230,36796:26494,36797:26786,36798:27167,36799:27189,36800:27836,36801:28040,36802:28169,36803:28248,36804:28988,36805:28966,36806:29031,36807:30151,36808:30465,36809:30813,36810:30977,36811:31077,36812:31216,36813:31456,36814:31505,36815:31911,36816:32057,36817:32918,36818:33750,36819:33931,36820:34121,36821:34909,36822:35059,36823:35359,36824:35388,36825:35412,36826:35443,36827:35937,36828:36062,36829:37284,36830:37478,36831:37758,36832:37912,36833:38556,36834:38808,36835:19978,36836:19976,36837:19998,36838:20055,36839:20887,36840:21104,36841:22478,36842:22580,36843:22732,36844:23330,36845:24120,36846:24773,36847:25854,36848:26465,36849:26454,36850:27972,36851:29366,36852:30067,36853:31331,36854:33976,36855:35698,36856:37304,36857:37664,36858:22065,36859:22516,36860:39166,36928:25325,36929:26893,36930:27542,36931:29165,36932:32340,36933:32887,36934:33394,36935:35302,36936:39135,36937:34645,36938:36785,36939:23611,36940:20280,36941:20449,36942:20405,36943:21767,36944:23072,36945:23517,36946:23529,36947:24515,36948:24910,36949:25391,36950:26032,36951:26187,36952:26862,36953:27035,36954:28024,36955:28145,36956:30003,36957:30137,36958:30495,36959:31070,36960:31206,36961:32051,36962:33251,36963:33455,36964:34218,36965:35242,36966:35386,36967:36523,36968:36763,36969:36914,36970:37341,36971:38663,36972:20154,36973:20161,36974:20995,36975:22645,36976:22764,36977:23563,36978:29978,36979:23613,36980:33102,36981:35338,36982:36805,36983:38499,36984:38765,36985:31525,36986:35535,36987:38920,36988:37218,36989:22259,36990:21416,36992:36887,36993:21561,36994:22402,36995:24101,36996:25512,36997:27700,36998:28810,36999:30561,37e3:31883,37001:32736,37002:34928,37003:36930,37004:37204,37005:37648,37006:37656,37007:38543,37008:29790,37009:39620,37010:23815,37011:23913,37012:25968,37013:26530,37014:36264,37015:38619,37016:25454,37017:26441,37018:26905,37019:33733,37020:38935,37021:38592,37022:35070,37023:28548,37024:25722,37025:23544,37026:19990,37027:28716,37028:30045,37029:26159,37030:20932,37031:21046,37032:21218,37033:22995,37034:24449,37035:24615,37036:25104,37037:25919,37038:25972,37039:26143,37040:26228,37041:26866,37042:26646,37043:27491,37044:28165,37045:29298,37046:29983,37047:30427,37048:31934,37049:32854,37050:22768,37051:35069,37052:35199,37053:35488,37054:35475,37055:35531,37056:36893,37057:37266,37058:38738,37059:38745,37060:25993,37061:31246,37062:33030,37063:38587,37064:24109,37065:24796,37066:25114,37067:26021,37068:26132,37069:26512,37070:30707,37071:31309,37072:31821,37073:32318,37074:33034,37075:36012,37076:36196,37077:36321,37078:36447,37079:30889,37080:20999,37081:25305,37082:25509,37083:25666,37084:25240,37085:35373,37086:31363,37087:31680,37088:35500,37089:38634,37090:32118,37091:33292,37092:34633,37093:20185,37094:20808,37095:21315,37096:21344,37097:23459,37098:23554,37099:23574,37100:24029,37101:25126,37102:25159,37103:25776,37104:26643,37105:26676,37106:27849,37107:27973,37108:27927,37109:26579,37110:28508,37111:29006,37112:29053,37113:26059,37114:31359,37115:31661,37116:32218,37184:32330,37185:32680,37186:33146,37187:33307,37188:33337,37189:34214,37190:35438,37191:36046,37192:36341,37193:36984,37194:36983,37195:37549,37196:37521,37197:38275,37198:39854,37199:21069,37200:21892,37201:28472,37202:28982,37203:20840,37204:31109,37205:32341,37206:33203,37207:31950,37208:22092,37209:22609,37210:23720,37211:25514,37212:26366,37213:26365,37214:26970,37215:29401,37216:30095,37217:30094,37218:30990,37219:31062,37220:31199,37221:31895,37222:32032,37223:32068,37224:34311,37225:35380,37226:38459,37227:36961,37228:40736,37229:20711,37230:21109,37231:21452,37232:21474,37233:20489,37234:21930,37235:22766,37236:22863,37237:29245,37238:23435,37239:23652,37240:21277,37241:24803,37242:24819,37243:25436,37244:25475,37245:25407,37246:25531,37248:25805,37249:26089,37250:26361,37251:24035,37252:27085,37253:27133,37254:28437,37255:29157,37256:20105,37257:30185,37258:30456,37259:31379,37260:31967,37261:32207,37262:32156,37263:32865,37264:33609,37265:33624,37266:33900,37267:33980,37268:34299,37269:35013,37270:36208,37271:36865,37272:36973,37273:37783,37274:38684,37275:39442,37276:20687,37277:22679,37278:24974,37279:33235,37280:34101,37281:36104,37282:36896,37283:20419,37284:20596,37285:21063,37286:21363,37287:24687,37288:25417,37289:26463,37290:28204,37291:36275,37292:36895,37293:20439,37294:23646,37295:36042,37296:26063,37297:32154,37298:21330,37299:34966,37300:20854,37301:25539,37302:23384,37303:23403,37304:23562,37305:25613,37306:26449,37307:36956,37308:20182,37309:22810,37310:22826,37311:27760,37312:35409,37313:21822,37314:22549,37315:22949,37316:24816,37317:25171,37318:26561,37319:33333,37320:26965,37321:38464,37322:39364,37323:39464,37324:20307,37325:22534,37326:23550,37327:32784,37328:23729,37329:24111,37330:24453,37331:24608,37332:24907,37333:25140,37334:26367,37335:27888,37336:28382,37337:32974,37338:33151,37339:33492,37340:34955,37341:36024,37342:36864,37343:36910,37344:38538,37345:40667,37346:39899,37347:20195,37348:21488,37349:22823,37350:31532,37351:37261,37352:38988,37353:40441,37354:28381,37355:28711,37356:21331,37357:21828,37358:23429,37359:25176,37360:25246,37361:25299,37362:27810,37363:28655,37364:29730,37365:35351,37366:37944,37367:28609,37368:35582,37369:33592,37370:20967,37371:34552,37372:21482,37440:21481,37441:20294,37442:36948,37443:36784,37444:22890,37445:33073,37446:24061,37447:31466,37448:36799,37449:26842,37450:35895,37451:29432,37452:40008,37453:27197,37454:35504,37455:20025,37456:21336,37457:22022,37458:22374,37459:25285,37460:25506,37461:26086,37462:27470,37463:28129,37464:28251,37465:28845,37466:30701,37467:31471,37468:31658,37469:32187,37470:32829,37471:32966,37472:34507,37473:35477,37474:37723,37475:22243,37476:22727,37477:24382,37478:26029,37479:26262,37480:27264,37481:27573,37482:30007,37483:35527,37484:20516,37485:30693,37486:22320,37487:24347,37488:24677,37489:26234,37490:27744,37491:30196,37492:31258,37493:32622,37494:33268,37495:34584,37496:36933,37497:39347,37498:31689,37499:30044,37500:31481,37501:31569,37502:33988,37504:36880,37505:31209,37506:31378,37507:33590,37508:23265,37509:30528,37510:20013,37511:20210,37512:23449,37513:24544,37514:25277,37515:26172,37516:26609,37517:27880,37518:34411,37519:34935,37520:35387,37521:37198,37522:37619,37523:39376,37524:27159,37525:28710,37526:29482,37527:33511,37528:33879,37529:36015,37530:19969,37531:20806,37532:20939,37533:21899,37534:23541,37535:24086,37536:24115,37537:24193,37538:24340,37539:24373,37540:24427,37541:24500,37542:25074,37543:25361,37544:26274,37545:26397,37546:28526,37547:29266,37548:30010,37549:30522,37550:32884,37551:33081,37552:33144,37553:34678,37554:35519,37555:35548,37556:36229,37557:36339,37558:37530,37559:38263,37560:38914,37561:40165,37562:21189,37563:25431,37564:30452,37565:26389,37566:27784,37567:29645,37568:36035,37569:37806,37570:38515,37571:27941,37572:22684,37573:26894,37574:27084,37575:36861,37576:37786,37577:30171,37578:36890,37579:22618,37580:26626,37581:25524,37582:27131,37583:20291,37584:28460,37585:26584,37586:36795,37587:34086,37588:32180,37589:37716,37590:26943,37591:28528,37592:22378,37593:22775,37594:23340,37595:32044,37596:29226,37597:21514,37598:37347,37599:40372,37600:20141,37601:20302,37602:20572,37603:20597,37604:21059,37605:35998,37606:21576,37607:22564,37608:23450,37609:24093,37610:24213,37611:24237,37612:24311,37613:24351,37614:24716,37615:25269,37616:25402,37617:25552,37618:26799,37619:27712,37620:30855,37621:31118,37622:31243,37623:32224,37624:33351,37625:35330,37626:35558,37627:36420,37628:36883,37696:37048,37697:37165,37698:37336,37699:40718,37700:27877,37701:25688,37702:25826,37703:25973,37704:28404,37705:30340,37706:31515,37707:36969,37708:37841,37709:28346,37710:21746,37711:24505,37712:25764,37713:36685,37714:36845,37715:37444,37716:20856,37717:22635,37718:22825,37719:23637,37720:24215,37721:28155,37722:32399,37723:29980,37724:36028,37725:36578,37726:39003,37727:28857,37728:20253,37729:27583,37730:28593,37731:3e4,37732:38651,37733:20814,37734:21520,37735:22581,37736:22615,37737:22956,37738:23648,37739:24466,37740:26007,37741:26460,37742:28193,37743:30331,37744:33759,37745:36077,37746:36884,37747:37117,37748:37709,37749:30757,37750:30778,37751:21162,37752:24230,37753:22303,37754:22900,37755:24594,37756:20498,37757:20826,37758:20908,37760:20941,37761:20992,37762:21776,37763:22612,37764:22616,37765:22871,37766:23445,37767:23798,37768:23947,37769:24764,37770:25237,37771:25645,37772:26481,37773:26691,37774:26812,37775:26847,37776:30423,37777:28120,37778:28271,37779:28059,37780:28783,37781:29128,37782:24403,37783:30168,37784:31095,37785:31561,37786:31572,37787:31570,37788:31958,37789:32113,37790:21040,37791:33891,37792:34153,37793:34276,37794:35342,37795:35588,37796:35910,37797:36367,37798:36867,37799:36879,37800:37913,37801:38518,37802:38957,37803:39472,37804:38360,37805:20685,37806:21205,37807:21516,37808:22530,37809:23566,37810:24999,37811:25758,37812:27934,37813:30643,37814:31461,37815:33012,37816:33796,37817:36947,37818:37509,37819:23776,37820:40199,37821:21311,37822:24471,37823:24499,37824:28060,37825:29305,37826:30563,37827:31167,37828:31716,37829:27602,37830:29420,37831:35501,37832:26627,37833:27233,37834:20984,37835:31361,37836:26932,37837:23626,37838:40182,37839:33515,37840:23493,37841:37193,37842:28702,37843:22136,37844:23663,37845:24775,37846:25958,37847:27788,37848:35930,37849:36929,37850:38931,37851:21585,37852:26311,37853:37389,37854:22856,37855:37027,37856:20869,37857:20045,37858:20970,37859:34201,37860:35598,37861:28760,37862:25466,37863:37707,37864:26978,37865:39348,37866:32260,37867:30071,37868:21335,37869:26976,37870:36575,37871:38627,37872:27741,37873:20108,37874:23612,37875:24336,37876:36841,37877:21250,37878:36049,37879:32905,37880:34425,37881:24319,37882:26085,37883:20083,37884:20837,37952:22914,37953:23615,37954:38894,37955:20219,37956:22922,37957:24525,37958:35469,37959:28641,37960:31152,37961:31074,37962:23527,37963:33905,37964:29483,37965:29105,37966:24180,37967:24565,37968:25467,37969:25754,37970:29123,37971:31896,37972:20035,37973:24316,37974:20043,37975:22492,37976:22178,37977:24745,37978:28611,37979:32013,37980:33021,37981:33075,37982:33215,37983:36786,37984:35223,37985:34468,37986:24052,37987:25226,37988:25773,37989:35207,37990:26487,37991:27874,37992:27966,37993:29750,37994:30772,37995:23110,37996:32629,37997:33453,37998:39340,37999:20467,38e3:24259,38001:25309,38002:25490,38003:25943,38004:26479,38005:30403,38006:29260,38007:32972,38008:32954,38009:36649,38010:37197,38011:20493,38012:22521,38013:23186,38014:26757,38016:26995,38017:29028,38018:29437,38019:36023,38020:22770,38021:36064,38022:38506,38023:36889,38024:34687,38025:31204,38026:30695,38027:33833,38028:20271,38029:21093,38030:21338,38031:25293,38032:26575,38033:27850,38034:30333,38035:31636,38036:31893,38037:33334,38038:34180,38039:36843,38040:26333,38041:28448,38042:29190,38043:32283,38044:33707,38045:39361,38046:40614,38047:20989,38048:31665,38049:30834,38050:31672,38051:32903,38052:31560,38053:27368,38054:24161,38055:32908,38056:30033,38057:30048,38058:20843,38059:37474,38060:28300,38061:30330,38062:37271,38063:39658,38064:20240,38065:32624,38066:25244,38067:31567,38068:38309,38069:40169,38070:22138,38071:22617,38072:34532,38073:38588,38074:20276,38075:21028,38076:21322,38077:21453,38078:21467,38079:24070,38080:25644,38081:26001,38082:26495,38083:27710,38084:27726,38085:29256,38086:29359,38087:29677,38088:30036,38089:32321,38090:33324,38091:34281,38092:36009,38093:31684,38094:37318,38095:29033,38096:38930,38097:39151,38098:25405,38099:26217,38100:30058,38101:30436,38102:30928,38103:34115,38104:34542,38105:21290,38106:21329,38107:21542,38108:22915,38109:24199,38110:24444,38111:24754,38112:25161,38113:25209,38114:25259,38115:26e3,38116:27604,38117:27852,38118:30130,38119:30382,38120:30865,38121:31192,38122:32203,38123:32631,38124:32933,38125:34987,38126:35513,38127:36027,38128:36991,38129:38750,38130:39131,38131:27147,38132:31800,38133:20633,38134:23614,38135:24494,38136:26503,38137:27608,38138:29749,38139:30473,38140:32654,38208:40763,38209:26570,38210:31255,38211:21305,38212:30091,38213:39661,38214:24422,38215:33181,38216:33777,38217:32920,38218:24380,38219:24517,38220:30050,38221:31558,38222:36924,38223:26727,38224:23019,38225:23195,38226:32016,38227:30334,38228:35628,38229:20469,38230:24426,38231:27161,38232:27703,38233:28418,38234:29922,38235:31080,38236:34920,38237:35413,38238:35961,38239:24287,38240:25551,38241:30149,38242:31186,38243:33495,38244:37672,38245:37618,38246:33948,38247:34541,38248:39981,38249:21697,38250:24428,38251:25996,38252:27996,38253:28693,38254:36007,38255:36051,38256:38971,38257:25935,38258:29942,38259:19981,38260:20184,38261:22496,38262:22827,38263:23142,38264:23500,38265:20904,38266:24067,38267:24220,38268:24598,38269:25206,38270:25975,38272:26023,38273:26222,38274:28014,38275:29238,38276:31526,38277:33104,38278:33178,38279:33433,38280:35676,38281:36e3,38282:36070,38283:36212,38284:38428,38285:38468,38286:20398,38287:25771,38288:27494,38289:33310,38290:33889,38291:34154,38292:37096,38293:23553,38294:26963,38295:39080,38296:33914,38297:34135,38298:20239,38299:21103,38300:24489,38301:24133,38302:26381,38303:31119,38304:33145,38305:35079,38306:35206,38307:28149,38308:24343,38309:25173,38310:27832,38311:20175,38312:29289,38313:39826,38314:20998,38315:21563,38316:22132,38317:22707,38318:24996,38319:25198,38320:28954,38321:22894,38322:31881,38323:31966,38324:32027,38325:38640,38326:25991,38327:32862,38328:19993,38329:20341,38330:20853,38331:22592,38332:24163,38333:24179,38334:24330,38335:26564,38336:20006,38337:34109,38338:38281,38339:38491,38340:31859,38341:38913,38342:20731,38343:22721,38344:30294,38345:30887,38346:21029,38347:30629,38348:34065,38349:31622,38350:20559,38351:22793,38352:29255,38353:31687,38354:32232,38355:36794,38356:36820,38357:36941,38358:20415,38359:21193,38360:23081,38361:24321,38362:38829,38363:20445,38364:33303,38365:37610,38366:22275,38367:25429,38368:27497,38369:29995,38370:35036,38371:36628,38372:31298,38373:21215,38374:22675,38375:24917,38376:25098,38377:26286,38378:27597,38379:31807,38380:33769,38381:20515,38382:20472,38383:21253,38384:21574,38385:22577,38386:22857,38387:23453,38388:23792,38389:23791,38390:23849,38391:24214,38392:25265,38393:25447,38394:25918,38395:26041,38396:26379,38464:27861,38465:27873,38466:28921,38467:30770,38468:32299,38469:32990,38470:33459,38471:33804,38472:34028,38473:34562,38474:35090,38475:35370,38476:35914,38477:37030,38478:37586,38479:39165,38480:40179,38481:40300,38482:20047,38483:20129,38484:20621,38485:21078,38486:22346,38487:22952,38488:24125,38489:24536,38490:24537,38491:25151,38492:26292,38493:26395,38494:26576,38495:26834,38496:20882,38497:32033,38498:32938,38499:33192,38500:35584,38501:35980,38502:36031,38503:37502,38504:38450,38505:21536,38506:38956,38507:21271,38508:20693,38509:21340,38510:22696,38511:25778,38512:26420,38513:29287,38514:30566,38515:31302,38516:37350,38517:21187,38518:27809,38519:27526,38520:22528,38521:24140,38522:22868,38523:26412,38524:32763,38525:20961,38526:30406,38528:25705,38529:30952,38530:39764,38531:40635,38532:22475,38533:22969,38534:26151,38535:26522,38536:27598,38537:21737,38538:27097,38539:24149,38540:33180,38541:26517,38542:39850,38543:26622,38544:40018,38545:26717,38546:20134,38547:20451,38548:21448,38549:25273,38550:26411,38551:27819,38552:36804,38553:20397,38554:32365,38555:40639,38556:19975,38557:24930,38558:28288,38559:28459,38560:34067,38561:21619,38562:26410,38563:39749,38564:24051,38565:31637,38566:23724,38567:23494,38568:34588,38569:28234,38570:34001,38571:31252,38572:33032,38573:22937,38574:31885,38575:27665,38576:30496,38577:21209,38578:22818,38579:28961,38580:29279,38581:30683,38582:38695,38583:40289,38584:26891,38585:23167,38586:23064,38587:20901,38588:21517,38589:21629,38590:26126,38591:30431,38592:36855,38593:37528,38594:40180,38595:23018,38596:29277,38597:28357,38598:20813,38599:26825,38600:32191,38601:32236,38602:38754,38603:40634,38604:25720,38605:27169,38606:33538,38607:22916,38608:23391,38609:27611,38610:29467,38611:30450,38612:32178,38613:32791,38614:33945,38615:20786,38616:26408,38617:40665,38618:30446,38619:26466,38620:21247,38621:39173,38622:23588,38623:25147,38624:31870,38625:36016,38626:21839,38627:24758,38628:32011,38629:38272,38630:21249,38631:20063,38632:20918,38633:22812,38634:29242,38635:32822,38636:37326,38637:24357,38638:30690,38639:21380,38640:24441,38641:32004,38642:34220,38643:35379,38644:36493,38645:38742,38646:26611,38647:34222,38648:37971,38649:24841,38650:24840,38651:27833,38652:30290,38720:35565,38721:36664,38722:21807,38723:20305,38724:20778,38725:21191,38726:21451,38727:23461,38728:24189,38729:24736,38730:24962,38731:25558,38732:26377,38733:26586,38734:28263,38735:28044,38736:29494,38737:29495,38738:30001,38739:31056,38740:35029,38741:35480,38742:36938,38743:37009,38744:37109,38745:38596,38746:34701,38747:22805,38748:20104,38749:20313,38750:19982,38751:35465,38752:36671,38753:38928,38754:20653,38755:24188,38756:22934,38757:23481,38758:24248,38759:25562,38760:25594,38761:25793,38762:26332,38763:26954,38764:27096,38765:27915,38766:28342,38767:29076,38768:29992,38769:31407,38770:32650,38771:32768,38772:33865,38773:33993,38774:35201,38775:35617,38776:36362,38777:36965,38778:38525,38779:39178,38780:24958,38781:25233,38782:27442,38784:27779,38785:28020,38786:32716,38787:32764,38788:28096,38789:32645,38790:34746,38791:35064,38792:26469,38793:33713,38794:38972,38795:38647,38796:27931,38797:32097,38798:33853,38799:37226,38800:20081,38801:21365,38802:23888,38803:27396,38804:28651,38805:34253,38806:34349,38807:35239,38808:21033,38809:21519,38810:23653,38811:26446,38812:26792,38813:29702,38814:29827,38815:30178,38816:35023,38817:35041,38818:37324,38819:38626,38820:38520,38821:24459,38822:29575,38823:31435,38824:33870,38825:25504,38826:30053,38827:21129,38828:27969,38829:28316,38830:29705,38831:30041,38832:30827,38833:31890,38834:38534,38835:31452,38836:40845,38837:20406,38838:24942,38839:26053,38840:34396,38841:20102,38842:20142,38843:20698,38844:20001,38845:20940,38846:23534,38847:26009,38848:26753,38849:28092,38850:29471,38851:30274,38852:30637,38853:31260,38854:31975,38855:33391,38856:35538,38857:36988,38858:37327,38859:38517,38860:38936,38861:21147,38862:32209,38863:20523,38864:21400,38865:26519,38866:28107,38867:29136,38868:29747,38869:33256,38870:36650,38871:38563,38872:40023,38873:40607,38874:29792,38875:22593,38876:28057,38877:32047,38878:39006,38879:20196,38880:20278,38881:20363,38882:20919,38883:21169,38884:23994,38885:24604,38886:29618,38887:31036,38888:33491,38889:37428,38890:38583,38891:38646,38892:38666,38893:40599,38894:40802,38895:26278,38896:27508,38897:21015,38898:21155,38899:28872,38900:35010,38901:24265,38902:24651,38903:24976,38904:28451,38905:29001,38906:31806,38907:32244,38908:32879,38976:34030,38977:36899,38978:37676,38979:21570,38980:39791,38981:27347,38982:28809,38983:36034,38984:36335,38985:38706,38986:21172,38987:23105,38988:24266,38989:24324,38990:26391,38991:27004,38992:27028,38993:28010,38994:28431,38995:29282,38996:29436,38997:31725,38998:32769,38999:32894,39e3:34635,39001:37070,39002:20845,39003:40595,39004:31108,39005:32907,39006:37682,39007:35542,39008:20525,39009:21644,39010:35441,39011:27498,39012:36036,39013:33031,39014:24785,39015:26528,39016:40434,39017:20121,39018:20120,39019:39952,39020:35435,39021:34241,39022:34152,39023:26880,39024:28286,39025:30871,39026:33109,39071:24332,39072:19984,39073:19989,39074:20010,39075:20017,39076:20022,39077:20028,39078:20031,39079:20034,39080:20054,39081:20056,39082:20098,39083:20101,39084:35947,39085:20106,39086:33298,39087:24333,39088:20110,39089:20126,39090:20127,39091:20128,39092:20130,39093:20144,39094:20147,39095:20150,39096:20174,39097:20173,39098:20164,39099:20166,39100:20162,39101:20183,39102:20190,39103:20205,39104:20191,39105:20215,39106:20233,39107:20314,39108:20272,39109:20315,39110:20317,39111:20311,39112:20295,39113:20342,39114:20360,39115:20367,39116:20376,39117:20347,39118:20329,39119:20336,39120:20369,39121:20335,39122:20358,39123:20374,39124:20760,39125:20436,39126:20447,39127:20430,39128:20440,39129:20443,39130:20433,39131:20442,39132:20432,39133:20452,39134:20453,39135:20506,39136:20520,39137:20500,39138:20522,39139:20517,39140:20485,39141:20252,39142:20470,39143:20513,39144:20521,39145:20524,39146:20478,39147:20463,39148:20497,39149:20486,39150:20547,39151:20551,39152:26371,39153:20565,39154:20560,39155:20552,39156:20570,39157:20566,39158:20588,39159:20600,39160:20608,39161:20634,39162:20613,39163:20660,39164:20658,39232:20681,39233:20682,39234:20659,39235:20674,39236:20694,39237:20702,39238:20709,39239:20717,39240:20707,39241:20718,39242:20729,39243:20725,39244:20745,39245:20737,39246:20738,39247:20758,39248:20757,39249:20756,39250:20762,39251:20769,39252:20794,39253:20791,39254:20796,39255:20795,39256:20799,39257:20800,39258:20818,39259:20812,39260:20820,39261:20834,39262:31480,39263:20841,39264:20842,39265:20846,39266:20864,39267:20866,39268:22232,39269:20876,39270:20873,39271:20879,39272:20881,39273:20883,39274:20885,39275:20886,39276:20900,39277:20902,39278:20898,39279:20905,39280:20906,39281:20907,39282:20915,39283:20913,39284:20914,39285:20912,39286:20917,39287:20925,39288:20933,39289:20937,39290:20955,39291:20960,39292:34389,39293:20969,39294:20973,39296:20976,39297:20981,39298:20990,39299:20996,39300:21003,39301:21012,39302:21006,39303:21031,39304:21034,39305:21038,39306:21043,39307:21049,39308:21071,39309:21060,39310:21067,39311:21068,39312:21086,39313:21076,39314:21098,39315:21108,39316:21097,39317:21107,39318:21119,39319:21117,39320:21133,39321:21140,39322:21138,39323:21105,39324:21128,39325:21137,39326:36776,39327:36775,39328:21164,39329:21165,39330:21180,39331:21173,39332:21185,39333:21197,39334:21207,39335:21214,39336:21219,39337:21222,39338:39149,39339:21216,39340:21235,39341:21237,39342:21240,39343:21241,39344:21254,39345:21256,39346:30008,39347:21261,39348:21264,39349:21263,39350:21269,39351:21274,39352:21283,39353:21295,39354:21297,39355:21299,39356:21304,39357:21312,39358:21318,39359:21317,39360:19991,39361:21321,39362:21325,39363:20950,39364:21342,39365:21353,39366:21358,39367:22808,39368:21371,39369:21367,39370:21378,39371:21398,39372:21408,39373:21414,39374:21413,39375:21422,39376:21424,39377:21430,39378:21443,39379:31762,39380:38617,39381:21471,39382:26364,39383:29166,39384:21486,39385:21480,39386:21485,39387:21498,39388:21505,39389:21565,39390:21568,39391:21548,39392:21549,39393:21564,39394:21550,39395:21558,39396:21545,39397:21533,39398:21582,39399:21647,39400:21621,39401:21646,39402:21599,39403:21617,39404:21623,39405:21616,39406:21650,39407:21627,39408:21632,39409:21622,39410:21636,39411:21648,39412:21638,39413:21703,39414:21666,39415:21688,39416:21669,39417:21676,39418:21700,39419:21704,39420:21672,39488:21675,39489:21698,39490:21668,39491:21694,39492:21692,39493:21720,39494:21733,39495:21734,39496:21775,39497:21780,39498:21757,39499:21742,39500:21741,39501:21754,39502:21730,39503:21817,39504:21824,39505:21859,39506:21836,39507:21806,39508:21852,39509:21829,39510:21846,39511:21847,39512:21816,39513:21811,39514:21853,39515:21913,39516:21888,39517:21679,39518:21898,39519:21919,39520:21883,39521:21886,39522:21912,39523:21918,39524:21934,39525:21884,39526:21891,39527:21929,39528:21895,39529:21928,39530:21978,39531:21957,39532:21983,39533:21956,39534:21980,39535:21988,39536:21972,39537:22036,39538:22007,39539:22038,39540:22014,39541:22013,39542:22043,39543:22009,39544:22094,39545:22096,39546:29151,39547:22068,39548:22070,39549:22066,39550:22072,39552:22123,39553:22116,39554:22063,39555:22124,39556:22122,39557:22150,39558:22144,39559:22154,39560:22176,39561:22164,39562:22159,39563:22181,39564:22190,39565:22198,39566:22196,39567:22210,39568:22204,39569:22209,39570:22211,39571:22208,39572:22216,39573:22222,39574:22225,39575:22227,39576:22231,39577:22254,39578:22265,39579:22272,39580:22271,39581:22276,39582:22281,39583:22280,39584:22283,39585:22285,39586:22291,39587:22296,39588:22294,39589:21959,39590:22300,39591:22310,39592:22327,39593:22328,39594:22350,39595:22331,39596:22336,39597:22351,39598:22377,39599:22464,39600:22408,39601:22369,39602:22399,39603:22409,39604:22419,39605:22432,39606:22451,39607:22436,39608:22442,39609:22448,39610:22467,39611:22470,39612:22484,39613:22482,39614:22483,39615:22538,39616:22486,39617:22499,39618:22539,39619:22553,39620:22557,39621:22642,39622:22561,39623:22626,39624:22603,39625:22640,39626:27584,39627:22610,39628:22589,39629:22649,39630:22661,39631:22713,39632:22687,39633:22699,39634:22714,39635:22750,39636:22715,39637:22712,39638:22702,39639:22725,39640:22739,39641:22737,39642:22743,39643:22745,39644:22744,39645:22757,39646:22748,39647:22756,39648:22751,39649:22767,39650:22778,39651:22777,39652:22779,39653:22780,39654:22781,39655:22786,39656:22794,39657:22800,39658:22811,39659:26790,39660:22821,39661:22828,39662:22829,39663:22834,39664:22840,39665:22846,39666:31442,39667:22869,39668:22864,39669:22862,39670:22874,39671:22872,39672:22882,39673:22880,39674:22887,39675:22892,39676:22889,39744:22904,39745:22913,39746:22941,39747:20318,39748:20395,39749:22947,39750:22962,39751:22982,39752:23016,39753:23004,39754:22925,39755:23001,39756:23002,39757:23077,39758:23071,39759:23057,39760:23068,39761:23049,39762:23066,39763:23104,39764:23148,39765:23113,39766:23093,39767:23094,39768:23138,39769:23146,39770:23194,39771:23228,39772:23230,39773:23243,39774:23234,39775:23229,39776:23267,39777:23255,39778:23270,39779:23273,39780:23254,39781:23290,39782:23291,39783:23308,39784:23307,39785:23318,39786:23346,39787:23248,39788:23338,39789:23350,39790:23358,39791:23363,39792:23365,39793:23360,39794:23377,39795:23381,39796:23386,39797:23387,39798:23397,39799:23401,39800:23408,39801:23411,39802:23413,39803:23416,39804:25992,39805:23418,39806:23424,39808:23427,39809:23462,39810:23480,39811:23491,39812:23495,39813:23497,39814:23508,39815:23504,39816:23524,39817:23526,39818:23522,39819:23518,39820:23525,39821:23531,39822:23536,39823:23542,39824:23539,39825:23557,39826:23559,39827:23560,39828:23565,39829:23571,39830:23584,39831:23586,39832:23592,39833:23608,39834:23609,39835:23617,39836:23622,39837:23630,39838:23635,39839:23632,39840:23631,39841:23409,39842:23660,39843:23662,39844:20066,39845:23670,39846:23673,39847:23692,39848:23697,39849:23700,39850:22939,39851:23723,39852:23739,39853:23734,39854:23740,39855:23735,39856:23749,39857:23742,39858:23751,39859:23769,39860:23785,39861:23805,39862:23802,39863:23789,39864:23948,39865:23786,39866:23819,39867:23829,39868:23831,39869:23900,39870:23839,39871:23835,39872:23825,39873:23828,39874:23842,39875:23834,39876:23833,39877:23832,39878:23884,39879:23890,39880:23886,39881:23883,39882:23916,39883:23923,39884:23926,39885:23943,39886:23940,39887:23938,39888:23970,39889:23965,39890:23980,39891:23982,39892:23997,39893:23952,39894:23991,39895:23996,39896:24009,39897:24013,39898:24019,39899:24018,39900:24022,39901:24027,39902:24043,39903:24050,39904:24053,39905:24075,39906:24090,39907:24089,39908:24081,39909:24091,39910:24118,39911:24119,39912:24132,39913:24131,39914:24128,39915:24142,39916:24151,39917:24148,39918:24159,39919:24162,39920:24164,39921:24135,39922:24181,39923:24182,39924:24186,39925:40636,39926:24191,39927:24224,39928:24257,39929:24258,39930:24264,39931:24272,39932:24271,4e4:24278,40001:24291,40002:24285,40003:24282,40004:24283,40005:24290,40006:24289,40007:24296,40008:24297,40009:24300,40010:24305,40011:24307,40012:24304,40013:24308,40014:24312,40015:24318,40016:24323,40017:24329,40018:24413,40019:24412,40020:24331,40021:24337,40022:24342,40023:24361,40024:24365,40025:24376,40026:24385,40027:24392,40028:24396,40029:24398,40030:24367,40031:24401,40032:24406,40033:24407,40034:24409,40035:24417,40036:24429,40037:24435,40038:24439,40039:24451,40040:24450,40041:24447,40042:24458,40043:24456,40044:24465,40045:24455,40046:24478,40047:24473,40048:24472,40049:24480,40050:24488,40051:24493,40052:24508,40053:24534,40054:24571,40055:24548,40056:24568,40057:24561,40058:24541,40059:24755,40060:24575,40061:24609,40062:24672,40064:24601,40065:24592,40066:24617,40067:24590,40068:24625,40069:24603,40070:24597,40071:24619,40072:24614,40073:24591,40074:24634,40075:24666,40076:24641,40077:24682,40078:24695,40079:24671,40080:24650,40081:24646,40082:24653,40083:24675,40084:24643,40085:24676,40086:24642,40087:24684,40088:24683,40089:24665,40090:24705,40091:24717,40092:24807,40093:24707,40094:24730,40095:24708,40096:24731,40097:24726,40098:24727,40099:24722,40100:24743,40101:24715,40102:24801,40103:24760,40104:24800,40105:24787,40106:24756,40107:24560,40108:24765,40109:24774,40110:24757,40111:24792,40112:24909,40113:24853,40114:24838,40115:24822,40116:24823,40117:24832,40118:24820,40119:24826,40120:24835,40121:24865,40122:24827,40123:24817,40124:24845,40125:24846,40126:24903,40127:24894,40128:24872,40129:24871,40130:24906,40131:24895,40132:24892,40133:24876,40134:24884,40135:24893,40136:24898,40137:24900,40138:24947,40139:24951,40140:24920,40141:24921,40142:24922,40143:24939,40144:24948,40145:24943,40146:24933,40147:24945,40148:24927,40149:24925,40150:24915,40151:24949,40152:24985,40153:24982,40154:24967,40155:25004,40156:24980,40157:24986,40158:24970,40159:24977,40160:25003,40161:25006,40162:25036,40163:25034,40164:25033,40165:25079,40166:25032,40167:25027,40168:25030,40169:25018,40170:25035,40171:32633,40172:25037,40173:25062,40174:25059,40175:25078,40176:25082,40177:25076,40178:25087,40179:25085,40180:25084,40181:25086,40182:25088,40183:25096,40184:25097,40185:25101,40186:25100,40187:25108,40188:25115,40256:25118,40257:25121,40258:25130,40259:25134,40260:25136,40261:25138,40262:25139,40263:25153,40264:25166,40265:25182,40266:25187,40267:25179,40268:25184,40269:25192,40270:25212,40271:25218,40272:25225,40273:25214,40274:25234,40275:25235,40276:25238,40277:25300,40278:25219,40279:25236,40280:25303,40281:25297,40282:25275,40283:25295,40284:25343,40285:25286,40286:25812,40287:25288,40288:25308,40289:25292,40290:25290,40291:25282,40292:25287,40293:25243,40294:25289,40295:25356,40296:25326,40297:25329,40298:25383,40299:25346,40300:25352,40301:25327,40302:25333,40303:25424,40304:25406,40305:25421,40306:25628,40307:25423,40308:25494,40309:25486,40310:25472,40311:25515,40312:25462,40313:25507,40314:25487,40315:25481,40316:25503,40317:25525,40318:25451,40320:25449,40321:25534,40322:25577,40323:25536,40324:25542,40325:25571,40326:25545,40327:25554,40328:25590,40329:25540,40330:25622,40331:25652,40332:25606,40333:25619,40334:25638,40335:25654,40336:25885,40337:25623,40338:25640,40339:25615,40340:25703,40341:25711,40342:25718,40343:25678,40344:25898,40345:25749,40346:25747,40347:25765,40348:25769,40349:25736,40350:25788,40351:25818,40352:25810,40353:25797,40354:25799,40355:25787,40356:25816,40357:25794,40358:25841,40359:25831,40360:33289,40361:25824,40362:25825,40363:25260,40364:25827,40365:25839,40366:25900,40367:25846,40368:25844,40369:25842,40370:25850,40371:25856,40372:25853,40373:25880,40374:25884,40375:25861,40376:25892,40377:25891,40378:25899,40379:25908,40380:25909,40381:25911,40382:25910,40383:25912,40384:30027,40385:25928,40386:25942,40387:25941,40388:25933,40389:25944,40390:25950,40391:25949,40392:25970,40393:25976,40394:25986,40395:25987,40396:35722,40397:26011,40398:26015,40399:26027,40400:26039,40401:26051,40402:26054,40403:26049,40404:26052,40405:26060,40406:26066,40407:26075,40408:26073,40409:26080,40410:26081,40411:26097,40412:26482,40413:26122,40414:26115,40415:26107,40416:26483,40417:26165,40418:26166,40419:26164,40420:26140,40421:26191,40422:26180,40423:26185,40424:26177,40425:26206,40426:26205,40427:26212,40428:26215,40429:26216,40430:26207,40431:26210,40432:26224,40433:26243,40434:26248,40435:26254,40436:26249,40437:26244,40438:26264,40439:26269,40440:26305,40441:26297,40442:26313,40443:26302,40444:26300,40512:26308,40513:26296,40514:26326,40515:26330,40516:26336,40517:26175,40518:26342,40519:26345,40520:26352,40521:26357,40522:26359,40523:26383,40524:26390,40525:26398,40526:26406,40527:26407,40528:38712,40529:26414,40530:26431,40531:26422,40532:26433,40533:26424,40534:26423,40535:26438,40536:26462,40537:26464,40538:26457,40539:26467,40540:26468,40541:26505,40542:26480,40543:26537,40544:26492,40545:26474,40546:26508,40547:26507,40548:26534,40549:26529,40550:26501,40551:26551,40552:26607,40553:26548,40554:26604,40555:26547,40556:26601,40557:26552,40558:26596,40559:26590,40560:26589,40561:26594,40562:26606,40563:26553,40564:26574,40565:26566,40566:26599,40567:27292,40568:26654,40569:26694,40570:26665,40571:26688,40572:26701,40573:26674,40574:26702,40576:26803,40577:26667,40578:26713,40579:26723,40580:26743,40581:26751,40582:26783,40583:26767,40584:26797,40585:26772,40586:26781,40587:26779,40588:26755,40589:27310,40590:26809,40591:26740,40592:26805,40593:26784,40594:26810,40595:26895,40596:26765,40597:26750,40598:26881,40599:26826,40600:26888,40601:26840,40602:26914,40603:26918,40604:26849,40605:26892,40606:26829,40607:26836,40608:26855,40609:26837,40610:26934,40611:26898,40612:26884,40613:26839,40614:26851,40615:26917,40616:26873,40617:26848,40618:26863,40619:26920,40620:26922,40621:26906,40622:26915,40623:26913,40624:26822,40625:27001,40626:26999,40627:26972,40628:27e3,40629:26987,40630:26964,40631:27006,40632:26990,40633:26937,40634:26996,40635:26941,40636:26969,40637:26928,40638:26977,40639:26974,40640:26973,40641:27009,40642:26986,40643:27058,40644:27054,40645:27088,40646:27071,40647:27073,40648:27091,40649:27070,40650:27086,40651:23528,40652:27082,40653:27101,40654:27067,40655:27075,40656:27047,40657:27182,40658:27025,40659:27040,40660:27036,40661:27029,40662:27060,40663:27102,40664:27112,40665:27138,40666:27163,40667:27135,40668:27402,40669:27129,40670:27122,40671:27111,40672:27141,40673:27057,40674:27166,40675:27117,40676:27156,40677:27115,40678:27146,40679:27154,40680:27329,40681:27171,40682:27155,40683:27204,40684:27148,40685:27250,40686:27190,40687:27256,40688:27207,40689:27234,40690:27225,40691:27238,40692:27208,40693:27192,40694:27170,40695:27280,40696:27277,40697:27296,40698:27268,40699:27298,40700:27299,40768:27287,40769:34327,40770:27323,40771:27331,40772:27330,40773:27320,40774:27315,40775:27308,40776:27358,40777:27345,40778:27359,40779:27306,40780:27354,40781:27370,40782:27387,40783:27397,40784:34326,40785:27386,40786:27410,40787:27414,40788:39729,40789:27423,40790:27448,40791:27447,40792:30428,40793:27449,40794:39150,40795:27463,40796:27459,40797:27465,40798:27472,40799:27481,40800:27476,40801:27483,40802:27487,40803:27489,40804:27512,40805:27513,40806:27519,40807:27520,40808:27524,40809:27523,40810:27533,40811:27544,40812:27541,40813:27550,40814:27556,40815:27562,40816:27563,40817:27567,40818:27570,40819:27569,40820:27571,40821:27575,40822:27580,40823:27590,40824:27595,40825:27603,40826:27615,40827:27628,40828:27627,40829:27635,40830:27631,40832:40638,40833:27656,40834:27667,40835:27668,40836:27675,40837:27684,40838:27683,40839:27742,40840:27733,40841:27746,40842:27754,40843:27778,40844:27789,40845:27802,40846:27777,40847:27803,40848:27774,40849:27752,40850:27763,40851:27794,40852:27792,40853:27844,40854:27889,40855:27859,40856:27837,40857:27863,40858:27845,40859:27869,40860:27822,40861:27825,40862:27838,40863:27834,40864:27867,40865:27887,40866:27865,40867:27882,40868:27935,40869:34893,40870:27958,40871:27947,40872:27965,40873:27960,40874:27929,40875:27957,40876:27955,40877:27922,40878:27916,40879:28003,40880:28051,40881:28004,40882:27994,40883:28025,40884:27993,40885:28046,40886:28053,40887:28644,40888:28037,40889:28153,40890:28181,40891:28170,40892:28085,40893:28103,40894:28134,40895:28088,40896:28102,40897:28140,40898:28126,40899:28108,40900:28136,40901:28114,40902:28101,40903:28154,40904:28121,40905:28132,40906:28117,40907:28138,40908:28142,40909:28205,40910:28270,40911:28206,40912:28185,40913:28274,40914:28255,40915:28222,40916:28195,40917:28267,40918:28203,40919:28278,40920:28237,40921:28191,40922:28227,40923:28218,40924:28238,40925:28196,40926:28415,40927:28189,40928:28216,40929:28290,40930:28330,40931:28312,40932:28361,40933:28343,40934:28371,40935:28349,40936:28335,40937:28356,40938:28338,40939:28372,40940:28373,40941:28303,40942:28325,40943:28354,40944:28319,40945:28481,40946:28433,40947:28748,40948:28396,40949:28408,40950:28414,40951:28479,40952:28402,40953:28465,40954:28399,40955:28466,40956:28364,161:65377,162:65378,163:65379,164:65380,165:65381,166:65382,167:65383,168:65384,169:65385,170:65386,171:65387,172:65388,173:65389,174:65390,175:65391,176:65392,177:65393,178:65394,179:65395,180:65396,181:65397,182:65398,183:65399,184:65400,185:65401,186:65402,187:65403,188:65404,189:65405,190:65406,191:65407,192:65408,193:65409,194:65410,195:65411,196:65412,197:65413,198:65414,199:65415,200:65416,201:65417,202:65418,203:65419,204:65420,205:65421,206:65422,207:65423,208:65424,209:65425,210:65426,211:65427,212:65428,213:65429,214:65430,215:65431,216:65432,217:65433,218:65434,219:65435,220:65436,221:65437,222:65438,223:65439,57408:28478,57409:28435,57410:28407,57411:28550,57412:28538,57413:28536,57414:28545,57415:28544,57416:28527,57417:28507,57418:28659,57419:28525,57420:28546,57421:28540,57422:28504,57423:28558,57424:28561,57425:28610,57426:28518,57427:28595,57428:28579,57429:28577,57430:28580,57431:28601,57432:28614,57433:28586,57434:28639,57435:28629,57436:28652,57437:28628,57438:28632,57439:28657,57440:28654,57441:28635,57442:28681,57443:28683,57444:28666,57445:28689,57446:28673,57447:28687,57448:28670,57449:28699,57450:28698,57451:28532,57452:28701,57453:28696,57454:28703,57455:28720,57456:28734,57457:28722,57458:28753,57459:28771,57460:28825,57461:28818,57462:28847,57463:28913,57464:28844,57465:28856,57466:28851,57467:28846,57468:28895,57469:28875,57470:28893,57472:28889,57473:28937,57474:28925,57475:28956,57476:28953,57477:29029,57478:29013,57479:29064,57480:29030,57481:29026,57482:29004,57483:29014,57484:29036,57485:29071,57486:29179,57487:29060,57488:29077,57489:29096,57490:29100,57491:29143,57492:29113,57493:29118,57494:29138,57495:29129,57496:29140,57497:29134,57498:29152,57499:29164,57500:29159,57501:29173,57502:29180,57503:29177,57504:29183,57505:29197,57506:29200,57507:29211,57508:29224,57509:29229,57510:29228,57511:29232,57512:29234,57513:29243,57514:29244,57515:29247,57516:29248,57517:29254,57518:29259,57519:29272,57520:29300,57521:29310,57522:29314,57523:29313,57524:29319,57525:29330,57526:29334,57527:29346,57528:29351,57529:29369,57530:29362,57531:29379,57532:29382,57533:29380,57534:29390,57535:29394,57536:29410,57537:29408,57538:29409,57539:29433,57540:29431,57541:20495,57542:29463,57543:29450,57544:29468,57545:29462,57546:29469,57547:29492,57548:29487,57549:29481,57550:29477,57551:29502,57552:29518,57553:29519,57554:40664,57555:29527,57556:29546,57557:29544,57558:29552,57559:29560,57560:29557,57561:29563,57562:29562,57563:29640,57564:29619,57565:29646,57566:29627,57567:29632,57568:29669,57569:29678,57570:29662,57571:29858,57572:29701,57573:29807,57574:29733,57575:29688,57576:29746,57577:29754,57578:29781,57579:29759,57580:29791,57581:29785,57582:29761,57583:29788,57584:29801,57585:29808,57586:29795,57587:29802,57588:29814,57589:29822,57590:29835,57591:29854,57592:29863,57593:29898,57594:29903,57595:29908,57596:29681,57664:29920,57665:29923,57666:29927,57667:29929,57668:29934,57669:29938,57670:29936,57671:29937,57672:29944,57673:29943,57674:29956,57675:29955,57676:29957,57677:29964,57678:29966,57679:29965,57680:29973,57681:29971,57682:29982,57683:29990,57684:29996,57685:30012,57686:30020,57687:30029,57688:30026,57689:30025,57690:30043,57691:30022,57692:30042,57693:30057,57694:30052,57695:30055,57696:30059,57697:30061,57698:30072,57699:30070,57700:30086,57701:30087,57702:30068,57703:30090,57704:30089,57705:30082,57706:30100,57707:30106,57708:30109,57709:30117,57710:30115,57711:30146,57712:30131,57713:30147,57714:30133,57715:30141,57716:30136,57717:30140,57718:30129,57719:30157,57720:30154,57721:30162,57722:30169,57723:30179,57724:30174,57725:30206,57726:30207,57728:30204,57729:30209,57730:30192,57731:30202,57732:30194,57733:30195,57734:30219,57735:30221,57736:30217,57737:30239,57738:30247,57739:30240,57740:30241,57741:30242,57742:30244,57743:30260,57744:30256,57745:30267,57746:30279,57747:30280,57748:30278,57749:30300,57750:30296,57751:30305,57752:30306,57753:30312,57754:30313,57755:30314,57756:30311,57757:30316,57758:30320,57759:30322,57760:30326,57761:30328,57762:30332,57763:30336,57764:30339,57765:30344,57766:30347,57767:30350,57768:30358,57769:30355,57770:30361,57771:30362,57772:30384,57773:30388,57774:30392,57775:30393,57776:30394,57777:30402,57778:30413,57779:30422,57780:30418,57781:30430,57782:30433,57783:30437,57784:30439,57785:30442,57786:34351,57787:30459,57788:30472,57789:30471,57790:30468,57791:30505,57792:30500,57793:30494,57794:30501,57795:30502,57796:30491,57797:30519,57798:30520,57799:30535,57800:30554,57801:30568,57802:30571,57803:30555,57804:30565,57805:30591,57806:30590,57807:30585,57808:30606,57809:30603,57810:30609,57811:30624,57812:30622,57813:30640,57814:30646,57815:30649,57816:30655,57817:30652,57818:30653,57819:30651,57820:30663,57821:30669,57822:30679,57823:30682,57824:30684,57825:30691,57826:30702,57827:30716,57828:30732,57829:30738,57830:31014,57831:30752,57832:31018,57833:30789,57834:30862,57835:30836,57836:30854,57837:30844,57838:30874,57839:30860,57840:30883,57841:30901,57842:30890,57843:30895,57844:30929,57845:30918,57846:30923,57847:30932,57848:30910,57849:30908,57850:30917,57851:30922,57852:30956,57920:30951,57921:30938,57922:30973,57923:30964,57924:30983,57925:30994,57926:30993,57927:31001,57928:31020,57929:31019,57930:31040,57931:31072,57932:31063,57933:31071,57934:31066,57935:31061,57936:31059,57937:31098,57938:31103,57939:31114,57940:31133,57941:31143,57942:40779,57943:31146,57944:31150,57945:31155,57946:31161,57947:31162,57948:31177,57949:31189,57950:31207,57951:31212,57952:31201,57953:31203,57954:31240,57955:31245,57956:31256,57957:31257,57958:31264,57959:31263,57960:31104,57961:31281,57962:31291,57963:31294,57964:31287,57965:31299,57966:31319,57967:31305,57968:31329,57969:31330,57970:31337,57971:40861,57972:31344,57973:31353,57974:31357,57975:31368,57976:31383,57977:31381,57978:31384,57979:31382,57980:31401,57981:31432,57982:31408,57984:31414,57985:31429,57986:31428,57987:31423,57988:36995,57989:31431,57990:31434,57991:31437,57992:31439,57993:31445,57994:31443,57995:31449,57996:31450,57997:31453,57998:31457,57999:31458,58e3:31462,58001:31469,58002:31472,58003:31490,58004:31503,58005:31498,58006:31494,58007:31539,58008:31512,58009:31513,58010:31518,58011:31541,58012:31528,58013:31542,58014:31568,58015:31610,58016:31492,58017:31565,58018:31499,58019:31564,58020:31557,58021:31605,58022:31589,58023:31604,58024:31591,58025:31600,58026:31601,58027:31596,58028:31598,58029:31645,58030:31640,58031:31647,58032:31629,58033:31644,58034:31642,58035:31627,58036:31634,58037:31631,58038:31581,58039:31641,58040:31691,58041:31681,58042:31692,58043:31695,58044:31668,58045:31686,58046:31709,58047:31721,58048:31761,58049:31764,58050:31718,58051:31717,58052:31840,58053:31744,58054:31751,58055:31763,58056:31731,58057:31735,58058:31767,58059:31757,58060:31734,58061:31779,58062:31783,58063:31786,58064:31775,58065:31799,58066:31787,58067:31805,58068:31820,58069:31811,58070:31828,58071:31823,58072:31808,58073:31824,58074:31832,58075:31839,58076:31844,58077:31830,58078:31845,58079:31852,58080:31861,58081:31875,58082:31888,58083:31908,58084:31917,58085:31906,58086:31915,58087:31905,58088:31912,58089:31923,58090:31922,58091:31921,58092:31918,58093:31929,58094:31933,58095:31936,58096:31941,58097:31938,58098:31960,58099:31954,58100:31964,58101:31970,58102:39739,58103:31983,58104:31986,58105:31988,58106:31990,58107:31994,58108:32006,58176:32002,58177:32028,58178:32021,58179:32010,58180:32069,58181:32075,58182:32046,58183:32050,58184:32063,58185:32053,58186:32070,58187:32115,58188:32086,58189:32078,58190:32114,58191:32104,58192:32110,58193:32079,58194:32099,58195:32147,58196:32137,58197:32091,58198:32143,58199:32125,58200:32155,58201:32186,58202:32174,58203:32163,58204:32181,58205:32199,58206:32189,58207:32171,58208:32317,58209:32162,58210:32175,58211:32220,58212:32184,58213:32159,58214:32176,58215:32216,58216:32221,58217:32228,58218:32222,58219:32251,58220:32242,58221:32225,58222:32261,58223:32266,58224:32291,58225:32289,58226:32274,58227:32305,58228:32287,58229:32265,58230:32267,58231:32290,58232:32326,58233:32358,58234:32315,58235:32309,58236:32313,58237:32323,58238:32311,58240:32306,58241:32314,58242:32359,58243:32349,58244:32342,58245:32350,58246:32345,58247:32346,58248:32377,58249:32362,58250:32361,58251:32380,58252:32379,58253:32387,58254:32213,58255:32381,58256:36782,58257:32383,58258:32392,58259:32393,58260:32396,58261:32402,58262:32400,58263:32403,58264:32404,58265:32406,58266:32398,58267:32411,58268:32412,58269:32568,58270:32570,58271:32581,58272:32588,58273:32589,58274:32590,58275:32592,58276:32593,58277:32597,58278:32596,58279:32600,58280:32607,58281:32608,58282:32616,58283:32617,58284:32615,58285:32632,58286:32642,58287:32646,58288:32643,58289:32648,58290:32647,58291:32652,58292:32660,58293:32670,58294:32669,58295:32666,58296:32675,58297:32687,58298:32690,58299:32697,58300:32686,58301:32694,58302:32696,58303:35697,58304:32709,58305:32710,58306:32714,58307:32725,58308:32724,58309:32737,58310:32742,58311:32745,58312:32755,58313:32761,58314:39132,58315:32774,58316:32772,58317:32779,58318:32786,58319:32792,58320:32793,58321:32796,58322:32801,58323:32808,58324:32831,58325:32827,58326:32842,58327:32838,58328:32850,58329:32856,58330:32858,58331:32863,58332:32866,58333:32872,58334:32883,58335:32882,58336:32880,58337:32886,58338:32889,58339:32893,58340:32895,58341:32900,58342:32902,58343:32901,58344:32923,58345:32915,58346:32922,58347:32941,58348:20880,58349:32940,58350:32987,58351:32997,58352:32985,58353:32989,58354:32964,58355:32986,58356:32982,58357:33033,58358:33007,58359:33009,58360:33051,58361:33065,58362:33059,58363:33071,58364:33099,58432:38539,58433:33094,58434:33086,58435:33107,58436:33105,58437:33020,58438:33137,58439:33134,58440:33125,58441:33126,58442:33140,58443:33155,58444:33160,58445:33162,58446:33152,58447:33154,58448:33184,58449:33173,58450:33188,58451:33187,58452:33119,58453:33171,58454:33193,58455:33200,58456:33205,58457:33214,58458:33208,58459:33213,58460:33216,58461:33218,58462:33210,58463:33225,58464:33229,58465:33233,58466:33241,58467:33240,58468:33224,58469:33242,58470:33247,58471:33248,58472:33255,58473:33274,58474:33275,58475:33278,58476:33281,58477:33282,58478:33285,58479:33287,58480:33290,58481:33293,58482:33296,58483:33302,58484:33321,58485:33323,58486:33336,58487:33331,58488:33344,58489:33369,58490:33368,58491:33373,58492:33370,58493:33375,58494:33380,58496:33378,58497:33384,58498:33386,58499:33387,58500:33326,58501:33393,58502:33399,58503:33400,58504:33406,58505:33421,58506:33426,58507:33451,58508:33439,58509:33467,58510:33452,58511:33505,58512:33507,58513:33503,58514:33490,58515:33524,58516:33523,58517:33530,58518:33683,58519:33539,58520:33531,58521:33529,58522:33502,58523:33542,58524:33500,58525:33545,58526:33497,58527:33589,58528:33588,58529:33558,58530:33586,58531:33585,58532:33600,58533:33593,58534:33616,58535:33605,58536:33583,58537:33579,58538:33559,58539:33560,58540:33669,58541:33690,58542:33706,58543:33695,58544:33698,58545:33686,58546:33571,58547:33678,58548:33671,58549:33674,58550:33660,58551:33717,58552:33651,58553:33653,58554:33696,58555:33673,58556:33704,58557:33780,58558:33811,58559:33771,58560:33742,58561:33789,58562:33795,58563:33752,58564:33803,58565:33729,58566:33783,58567:33799,58568:33760,58569:33778,58570:33805,58571:33826,58572:33824,58573:33725,58574:33848,58575:34054,58576:33787,58577:33901,58578:33834,58579:33852,58580:34138,58581:33924,58582:33911,58583:33899,58584:33965,58585:33902,58586:33922,58587:33897,58588:33862,58589:33836,58590:33903,58591:33913,58592:33845,58593:33994,58594:33890,58595:33977,58596:33983,58597:33951,58598:34009,58599:33997,58600:33979,58601:34010,58602:34e3,58603:33985,58604:33990,58605:34006,58606:33953,58607:34081,58608:34047,58609:34036,58610:34071,58611:34072,58612:34092,58613:34079,58614:34069,58615:34068,58616:34044,58617:34112,58618:34147,58619:34136,58620:34120,58688:34113,58689:34306,58690:34123,58691:34133,58692:34176,58693:34212,58694:34184,58695:34193,58696:34186,58697:34216,58698:34157,58699:34196,58700:34203,58701:34282,58702:34183,58703:34204,58704:34167,58705:34174,58706:34192,58707:34249,58708:34234,58709:34255,58710:34233,58711:34256,58712:34261,58713:34269,58714:34277,58715:34268,58716:34297,58717:34314,58718:34323,58719:34315,58720:34302,58721:34298,58722:34310,58723:34338,58724:34330,58725:34352,58726:34367,58727:34381,58728:20053,58729:34388,58730:34399,58731:34407,58732:34417,58733:34451,58734:34467,58735:34473,58736:34474,58737:34443,58738:34444,58739:34486,58740:34479,58741:34500,58742:34502,58743:34480,58744:34505,58745:34851,58746:34475,58747:34516,58748:34526,58749:34537,58750:34540,58752:34527,58753:34523,58754:34543,58755:34578,58756:34566,58757:34568,58758:34560,58759:34563,58760:34555,58761:34577,58762:34569,58763:34573,58764:34553,58765:34570,58766:34612,58767:34623,58768:34615,58769:34619,58770:34597,58771:34601,58772:34586,58773:34656,58774:34655,58775:34680,58776:34636,58777:34638,58778:34676,58779:34647,58780:34664,58781:34670,58782:34649,58783:34643,58784:34659,58785:34666,58786:34821,58787:34722,58788:34719,58789:34690,58790:34735,58791:34763,58792:34749,58793:34752,58794:34768,58795:38614,58796:34731,58797:34756,58798:34739,58799:34759,58800:34758,58801:34747,58802:34799,58803:34802,58804:34784,58805:34831,58806:34829,58807:34814,58808:34806,58809:34807,58810:34830,58811:34770,58812:34833,58813:34838,58814:34837,58815:34850,58816:34849,58817:34865,58818:34870,58819:34873,58820:34855,58821:34875,58822:34884,58823:34882,58824:34898,58825:34905,58826:34910,58827:34914,58828:34923,58829:34945,58830:34942,58831:34974,58832:34933,58833:34941,58834:34997,58835:34930,58836:34946,58837:34967,58838:34962,58839:34990,58840:34969,58841:34978,58842:34957,58843:34980,58844:34992,58845:35007,58846:34993,58847:35011,58848:35012,58849:35028,58850:35032,58851:35033,58852:35037,58853:35065,58854:35074,58855:35068,58856:35060,58857:35048,58858:35058,58859:35076,58860:35084,58861:35082,58862:35091,58863:35139,58864:35102,58865:35109,58866:35114,58867:35115,58868:35137,58869:35140,58870:35131,58871:35126,58872:35128,58873:35148,58874:35101,58875:35168,58876:35166,58944:35174,58945:35172,58946:35181,58947:35178,58948:35183,58949:35188,58950:35191,58951:35198,58952:35203,58953:35208,58954:35210,58955:35219,58956:35224,58957:35233,58958:35241,58959:35238,58960:35244,58961:35247,58962:35250,58963:35258,58964:35261,58965:35263,58966:35264,58967:35290,58968:35292,58969:35293,58970:35303,58971:35316,58972:35320,58973:35331,58974:35350,58975:35344,58976:35340,58977:35355,58978:35357,58979:35365,58980:35382,58981:35393,58982:35419,58983:35410,58984:35398,58985:35400,58986:35452,58987:35437,58988:35436,58989:35426,58990:35461,58991:35458,58992:35460,58993:35496,58994:35489,58995:35473,58996:35493,58997:35494,58998:35482,58999:35491,59e3:35524,59001:35533,59002:35522,59003:35546,59004:35563,59005:35571,59006:35559,59008:35556,59009:35569,59010:35604,59011:35552,59012:35554,59013:35575,59014:35550,59015:35547,59016:35596,59017:35591,59018:35610,59019:35553,59020:35606,59021:35600,59022:35607,59023:35616,59024:35635,59025:38827,59026:35622,59027:35627,59028:35646,59029:35624,59030:35649,59031:35660,59032:35663,59033:35662,59034:35657,59035:35670,59036:35675,59037:35674,59038:35691,59039:35679,59040:35692,59041:35695,59042:35700,59043:35709,59044:35712,59045:35724,59046:35726,59047:35730,59048:35731,59049:35734,59050:35737,59051:35738,59052:35898,59053:35905,59054:35903,59055:35912,59056:35916,59057:35918,59058:35920,59059:35925,59060:35938,59061:35948,59062:35960,59063:35962,59064:35970,59065:35977,59066:35973,59067:35978,59068:35981,59069:35982,59070:35988,59071:35964,59072:35992,59073:25117,59074:36013,59075:36010,59076:36029,59077:36018,59078:36019,59079:36014,59080:36022,59081:36040,59082:36033,59083:36068,59084:36067,59085:36058,59086:36093,59087:36090,59088:36091,59089:36100,59090:36101,59091:36106,59092:36103,59093:36111,59094:36109,59095:36112,59096:40782,59097:36115,59098:36045,59099:36116,59100:36118,59101:36199,59102:36205,59103:36209,59104:36211,59105:36225,59106:36249,59107:36290,59108:36286,59109:36282,59110:36303,59111:36314,59112:36310,59113:36300,59114:36315,59115:36299,59116:36330,59117:36331,59118:36319,59119:36323,59120:36348,59121:36360,59122:36361,59123:36351,59124:36381,59125:36382,59126:36368,59127:36383,59128:36418,59129:36405,59130:36400,59131:36404,59132:36426,59200:36423,59201:36425,59202:36428,59203:36432,59204:36424,59205:36441,59206:36452,59207:36448,59208:36394,59209:36451,59210:36437,59211:36470,59212:36466,59213:36476,59214:36481,59215:36487,59216:36485,59217:36484,59218:36491,59219:36490,59220:36499,59221:36497,59222:36500,59223:36505,59224:36522,59225:36513,59226:36524,59227:36528,59228:36550,59229:36529,59230:36542,59231:36549,59232:36552,59233:36555,59234:36571,59235:36579,59236:36604,59237:36603,59238:36587,59239:36606,59240:36618,59241:36613,59242:36629,59243:36626,59244:36633,59245:36627,59246:36636,59247:36639,59248:36635,59249:36620,59250:36646,59251:36659,59252:36667,59253:36665,59254:36677,59255:36674,59256:36670,59257:36684,59258:36681,59259:36678,59260:36686,59261:36695,59262:36700,59264:36706,59265:36707,59266:36708,59267:36764,59268:36767,59269:36771,59270:36781,59271:36783,59272:36791,59273:36826,59274:36837,59275:36834,59276:36842,59277:36847,59278:36999,59279:36852,59280:36869,59281:36857,59282:36858,59283:36881,59284:36885,59285:36897,59286:36877,59287:36894,59288:36886,59289:36875,59290:36903,59291:36918,59292:36917,59293:36921,59294:36856,59295:36943,59296:36944,59297:36945,59298:36946,59299:36878,59300:36937,59301:36926,59302:36950,59303:36952,59304:36958,59305:36968,59306:36975,59307:36982,59308:38568,59309:36978,59310:36994,59311:36989,59312:36993,59313:36992,59314:37002,59315:37001,59316:37007,59317:37032,59318:37039,59319:37041,59320:37045,59321:37090,59322:37092,59323:25160,59324:37083,59325:37122,59326:37138,59327:37145,59328:37170,59329:37168,59330:37194,59331:37206,59332:37208,59333:37219,59334:37221,59335:37225,59336:37235,59337:37234,59338:37259,59339:37257,59340:37250,59341:37282,59342:37291,59343:37295,59344:37290,59345:37301,59346:37300,59347:37306,59348:37312,59349:37313,59350:37321,59351:37323,59352:37328,59353:37334,59354:37343,59355:37345,59356:37339,59357:37372,59358:37365,59359:37366,59360:37406,59361:37375,59362:37396,59363:37420,59364:37397,59365:37393,59366:37470,59367:37463,59368:37445,59369:37449,59370:37476,59371:37448,59372:37525,59373:37439,59374:37451,59375:37456,59376:37532,59377:37526,59378:37523,59379:37531,59380:37466,59381:37583,59382:37561,59383:37559,59384:37609,59385:37647,59386:37626,59387:37700,59388:37678,59456:37657,59457:37666,59458:37658,59459:37667,59460:37690,59461:37685,59462:37691,59463:37724,59464:37728,59465:37756,59466:37742,59467:37718,59468:37808,59469:37804,59470:37805,59471:37780,59472:37817,59473:37846,59474:37847,59475:37864,59476:37861,59477:37848,59478:37827,59479:37853,59480:37840,59481:37832,59482:37860,59483:37914,59484:37908,59485:37907,59486:37891,59487:37895,59488:37904,59489:37942,59490:37931,59491:37941,59492:37921,59493:37946,59494:37953,59495:37970,59496:37956,59497:37979,59498:37984,59499:37986,59500:37982,59501:37994,59502:37417,59503:38e3,59504:38005,59505:38007,59506:38013,59507:37978,59508:38012,59509:38014,59510:38017,59511:38015,59512:38274,59513:38279,59514:38282,59515:38292,59516:38294,59517:38296,59518:38297,59520:38304,59521:38312,59522:38311,59523:38317,59524:38332,59525:38331,59526:38329,59527:38334,59528:38346,59529:28662,59530:38339,59531:38349,59532:38348,59533:38357,59534:38356,59535:38358,59536:38364,59537:38369,59538:38373,59539:38370,59540:38433,59541:38440,59542:38446,59543:38447,59544:38466,59545:38476,59546:38479,59547:38475,59548:38519,59549:38492,59550:38494,59551:38493,59552:38495,59553:38502,59554:38514,59555:38508,59556:38541,59557:38552,59558:38549,59559:38551,59560:38570,59561:38567,59562:38577,59563:38578,59564:38576,59565:38580,59566:38582,59567:38584,59568:38585,59569:38606,59570:38603,59571:38601,59572:38605,59573:35149,59574:38620,59575:38669,59576:38613,59577:38649,59578:38660,59579:38662,59580:38664,59581:38675,59582:38670,59583:38673,59584:38671,59585:38678,59586:38681,59587:38692,59588:38698,59589:38704,59590:38713,59591:38717,59592:38718,59593:38724,59594:38726,59595:38728,59596:38722,59597:38729,59598:38748,59599:38752,59600:38756,59601:38758,59602:38760,59603:21202,59604:38763,59605:38769,59606:38777,59607:38789,59608:38780,59609:38785,59610:38778,59611:38790,59612:38795,59613:38799,59614:38800,59615:38812,59616:38824,59617:38822,59618:38819,59619:38835,59620:38836,59621:38851,59622:38854,59623:38856,59624:38859,59625:38876,59626:38893,59627:40783,59628:38898,59629:31455,59630:38902,59631:38901,59632:38927,59633:38924,59634:38968,59635:38948,59636:38945,59637:38967,59638:38973,59639:38982,59640:38991,59641:38987,59642:39019,59643:39023,59644:39024,59712:39025,59713:39028,59714:39027,59715:39082,59716:39087,59717:39089,59718:39094,59719:39108,59720:39107,59721:39110,59722:39145,59723:39147,59724:39171,59725:39177,59726:39186,59727:39188,59728:39192,59729:39201,59730:39197,59731:39198,59732:39204,59733:39200,59734:39212,59735:39214,59736:39229,59737:39230,59738:39234,59739:39241,59740:39237,59741:39248,59742:39243,59743:39249,59744:39250,59745:39244,59746:39253,59747:39319,59748:39320,59749:39333,59750:39341,59751:39342,59752:39356,59753:39391,59754:39387,59755:39389,59756:39384,59757:39377,59758:39405,59759:39406,59760:39409,59761:39410,59762:39419,59763:39416,59764:39425,59765:39439,59766:39429,59767:39394,59768:39449,59769:39467,59770:39479,59771:39493,59772:39490,59773:39488,59774:39491,59776:39486,59777:39509,59778:39501,59779:39515,59780:39511,59781:39519,59782:39522,59783:39525,59784:39524,59785:39529,59786:39531,59787:39530,59788:39597,59789:39600,59790:39612,59791:39616,59792:39631,59793:39633,59794:39635,59795:39636,59796:39646,59797:39647,59798:39650,59799:39651,59800:39654,59801:39663,59802:39659,59803:39662,59804:39668,59805:39665,59806:39671,59807:39675,59808:39686,59809:39704,59810:39706,59811:39711,59812:39714,59813:39715,59814:39717,59815:39719,59816:39720,59817:39721,59818:39722,59819:39726,59820:39727,59821:39730,59822:39748,59823:39747,59824:39759,59825:39757,59826:39758,59827:39761,59828:39768,59829:39796,59830:39827,59831:39811,59832:39825,59833:39830,59834:39831,59835:39839,59836:39840,59837:39848,59838:39860,59839:39872,59840:39882,59841:39865,59842:39878,59843:39887,59844:39889,59845:39890,59846:39907,59847:39906,59848:39908,59849:39892,59850:39905,59851:39994,59852:39922,59853:39921,59854:39920,59855:39957,59856:39956,59857:39945,59858:39955,59859:39948,59860:39942,59861:39944,59862:39954,59863:39946,59864:39940,59865:39982,59866:39963,59867:39973,59868:39972,59869:39969,59870:39984,59871:40007,59872:39986,59873:40006,59874:39998,59875:40026,59876:40032,59877:40039,59878:40054,59879:40056,59880:40167,59881:40172,59882:40176,59883:40201,59884:40200,59885:40171,59886:40195,59887:40198,59888:40234,59889:40230,59890:40367,59891:40227,59892:40223,59893:40260,59894:40213,59895:40210,59896:40257,59897:40255,59898:40254,59899:40262,59900:40264,59968:40285,59969:40286,59970:40292,59971:40273,59972:40272,59973:40281,59974:40306,59975:40329,59976:40327,59977:40363,59978:40303,59979:40314,59980:40346,59981:40356,59982:40361,59983:40370,59984:40388,59985:40385,59986:40379,59987:40376,59988:40378,59989:40390,59990:40399,59991:40386,59992:40409,59993:40403,59994:40440,59995:40422,59996:40429,59997:40431,59998:40445,59999:40474,6e4:40475,60001:40478,60002:40565,60003:40569,60004:40573,60005:40577,60006:40584,60007:40587,60008:40588,60009:40594,60010:40597,60011:40593,60012:40605,60013:40613,60014:40617,60015:40632,60016:40618,60017:40621,60018:38753,60019:40652,60020:40654,60021:40655,60022:40656,60023:40660,60024:40668,60025:40670,60026:40669,60027:40672,60028:40677,60029:40680,60030:40687,60032:40692,60033:40694,60034:40695,60035:40697,60036:40699,60037:40700,60038:40701,60039:40711,60040:40712,60041:30391,60042:40725,60043:40737,60044:40748,60045:40766,60046:40778,60047:40786,60048:40788,60049:40803,60050:40799,60051:40800,60052:40801,60053:40806,60054:40807,60055:40812,60056:40810,60057:40823,60058:40818,60059:40822,60060:40853,60061:40860,60062:40864,60063:22575,60064:27079,60065:36953,60066:29796,60067:20956,60068:29081}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(1),c=r(2);e.decode=function(o,e){var r=new Uint8ClampedArray(o.length);r.set(o);for(var s=new t.default(285,256,0),a=new c.default(s,r),n=new Uint8ClampedArray(e),d=!1,l=0;l<e;l++){var i=a.evaluateAt(s.exp(l+s.generatorBase));n[n.length-1-l]=i,0!==i&&(d=!0)}if(!d)return r;var B=new c.default(s,n),k=function(o,e,r,t){var c;e.degree()<r.degree()&&(e=(c=[r,e])[0],r=c[1]);for(var s=e,a=r,n=o.zero,d=o.one;a.degree()>=t/2;){var l=s,i=n;if(n=d,(s=a).isZero())return null;a=l;for(var B=o.zero,k=s.getCoefficient(s.degree()),u=o.inverse(k);a.degree()>=s.degree()&&!a.isZero();){var C=a.degree()-s.degree(),m=o.multiply(a.getCoefficient(a.degree()),u);B=B.addOrSubtract(o.buildMonomial(C,m)),a=a.addOrSubtract(s.multiplyByMonomial(C,m))}if(d=B.multiplyPoly(n).addOrSubtract(i),a.degree()>=s.degree())return null}var f=d.getCoefficient(0);if(0===f)return null;var w=o.inverse(f);return[d.multiply(w),a.multiply(w)]}(s,s.buildMonomial(e,1),B,e);if(null===k)return null;var u=function(o,e){var r=e.degree();if(1===r)return[e.getCoefficient(1)];for(var t=new Array(r),c=0,s=1;s<o.size&&c<r;s++)0===e.evaluateAt(s)&&(t[c]=o.inverse(s),c++);return c!==r?null:t}(s,k[0]);if(null==u)return null;for(var C=function(o,e,r){for(var c=r.length,s=new Array(c),a=0;a<c;a++){for(var n=o.inverse(r[a]),d=1,l=0;l<c;l++)a!==l&&(d=o.multiply(d,t.addOrSubtractGF(1,o.multiply(r[l],n))));s[a]=o.multiply(e.evaluateAt(n),o.inverse(d)),0!==o.generatorBase&&(s[a]=o.multiply(s[a],n))}return s}(s,k[1],u),m=0;m<u.length;m++){var f=r.length-1-s.log(u[m]);if(f<0)return null;r[f]=t.addOrSubtractGF(r[f],C[m])}return r}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0}),e.VERSIONS=[{infoBits:null,versionNumber:1,alignmentPatternCenters:[],errorCorrectionLevels:[{ecCodewordsPerBlock:7,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:19}]},{ecCodewordsPerBlock:10,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:16}]},{ecCodewordsPerBlock:13,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:13}]},{ecCodewordsPerBlock:17,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:9}]}]},{infoBits:null,versionNumber:2,alignmentPatternCenters:[6,18],errorCorrectionLevels:[{ecCodewordsPerBlock:10,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:34}]},{ecCodewordsPerBlock:16,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:28}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:22}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:16}]}]},{infoBits:null,versionNumber:3,alignmentPatternCenters:[6,22],errorCorrectionLevels:[{ecCodewordsPerBlock:15,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:55}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:44}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:17}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:13}]}]},{infoBits:null,versionNumber:4,alignmentPatternCenters:[6,26],errorCorrectionLevels:[{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:80}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:32}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:24}]},{ecCodewordsPerBlock:16,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:9}]}]},{infoBits:null,versionNumber:5,alignmentPatternCenters:[6,30],errorCorrectionLevels:[{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:108}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:43}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:15},{numBlocks:2,dataCodewordsPerBlock:16}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:11},{numBlocks:2,dataCodewordsPerBlock:12}]}]},{infoBits:null,versionNumber:6,alignmentPatternCenters:[6,34],errorCorrectionLevels:[{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:68}]},{ecCodewordsPerBlock:16,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:27}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:19}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:15}]}]},{infoBits:31892,versionNumber:7,alignmentPatternCenters:[6,22,38],errorCorrectionLevels:[{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:78}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:31}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:14},{numBlocks:4,dataCodewordsPerBlock:15}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:13},{numBlocks:1,dataCodewordsPerBlock:14}]}]},{infoBits:34236,versionNumber:8,alignmentPatternCenters:[6,24,42],errorCorrectionLevels:[{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:97}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:38},{numBlocks:2,dataCodewordsPerBlock:39}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:18},{numBlocks:2,dataCodewordsPerBlock:19}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:14},{numBlocks:2,dataCodewordsPerBlock:15}]}]},{infoBits:39577,versionNumber:9,alignmentPatternCenters:[6,26,46],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:36},{numBlocks:2,dataCodewordsPerBlock:37}]},{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:16},{numBlocks:4,dataCodewordsPerBlock:17}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:12},{numBlocks:4,dataCodewordsPerBlock:13}]}]},{infoBits:42195,versionNumber:10,alignmentPatternCenters:[6,28,50],errorCorrectionLevels:[{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:68},{numBlocks:2,dataCodewordsPerBlock:69}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:43},{numBlocks:1,dataCodewordsPerBlock:44}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:19},{numBlocks:2,dataCodewordsPerBlock:20}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:15},{numBlocks:2,dataCodewordsPerBlock:16}]}]},{infoBits:48118,versionNumber:11,alignmentPatternCenters:[6,30,54],errorCorrectionLevels:[{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:81}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:50},{numBlocks:4,dataCodewordsPerBlock:51}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:22},{numBlocks:4,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:12},{numBlocks:8,dataCodewordsPerBlock:13}]}]},{infoBits:51042,versionNumber:12,alignmentPatternCenters:[6,32,58],errorCorrectionLevels:[{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:92},{numBlocks:2,dataCodewordsPerBlock:93}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:36},{numBlocks:2,dataCodewordsPerBlock:37}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:20},{numBlocks:6,dataCodewordsPerBlock:21}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:14},{numBlocks:4,dataCodewordsPerBlock:15}]}]},{infoBits:55367,versionNumber:13,alignmentPatternCenters:[6,34,62],errorCorrectionLevels:[{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:107}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:37},{numBlocks:1,dataCodewordsPerBlock:38}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:20},{numBlocks:4,dataCodewordsPerBlock:21}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:11},{numBlocks:4,dataCodewordsPerBlock:12}]}]},{infoBits:58893,versionNumber:14,alignmentPatternCenters:[6,26,46,66],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:115},{numBlocks:1,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:40},{numBlocks:5,dataCodewordsPerBlock:41}]},{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:16},{numBlocks:5,dataCodewordsPerBlock:17}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:12},{numBlocks:5,dataCodewordsPerBlock:13}]}]},{infoBits:63784,versionNumber:15,alignmentPatternCenters:[6,26,48,70],errorCorrectionLevels:[{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:87},{numBlocks:1,dataCodewordsPerBlock:88}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:41},{numBlocks:5,dataCodewordsPerBlock:42}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:24},{numBlocks:7,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:12},{numBlocks:7,dataCodewordsPerBlock:13}]}]},{infoBits:68472,versionNumber:16,alignmentPatternCenters:[6,26,50,74],errorCorrectionLevels:[{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:98},{numBlocks:1,dataCodewordsPerBlock:99}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:45},{numBlocks:3,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:19},{numBlocks:2,dataCodewordsPerBlock:20}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:15},{numBlocks:13,dataCodewordsPerBlock:16}]}]},{infoBits:70749,versionNumber:17,alignmentPatternCenters:[6,30,54,78],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:107},{numBlocks:5,dataCodewordsPerBlock:108}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:46},{numBlocks:1,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:22},{numBlocks:15,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:14},{numBlocks:17,dataCodewordsPerBlock:15}]}]},{infoBits:76311,versionNumber:18,alignmentPatternCenters:[6,30,56,82],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:120},{numBlocks:1,dataCodewordsPerBlock:121}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:9,dataCodewordsPerBlock:43},{numBlocks:4,dataCodewordsPerBlock:44}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:22},{numBlocks:1,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:14},{numBlocks:19,dataCodewordsPerBlock:15}]}]},{infoBits:79154,versionNumber:19,alignmentPatternCenters:[6,30,58,86],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:113},{numBlocks:4,dataCodewordsPerBlock:114}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:44},{numBlocks:11,dataCodewordsPerBlock:45}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:21},{numBlocks:4,dataCodewordsPerBlock:22}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:9,dataCodewordsPerBlock:13},{numBlocks:16,dataCodewordsPerBlock:14}]}]},{infoBits:84390,versionNumber:20,alignmentPatternCenters:[6,34,62,90],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:107},{numBlocks:5,dataCodewordsPerBlock:108}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:41},{numBlocks:13,dataCodewordsPerBlock:42}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:24},{numBlocks:5,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:15},{numBlocks:10,dataCodewordsPerBlock:16}]}]},{infoBits:87683,versionNumber:21,alignmentPatternCenters:[6,28,50,72,94],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:116},{numBlocks:4,dataCodewordsPerBlock:117}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:42}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:22},{numBlocks:6,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:16},{numBlocks:6,dataCodewordsPerBlock:17}]}]},{infoBits:92361,versionNumber:22,alignmentPatternCenters:[6,26,50,74,98],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:111},{numBlocks:7,dataCodewordsPerBlock:112}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:24},{numBlocks:16,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:34,dataCodewordsPerBlock:13}]}]},{infoBits:96236,versionNumber:23,alignmentPatternCenters:[6,30,54,74,102],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:121},{numBlocks:5,dataCodewordsPerBlock:122}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:47},{numBlocks:14,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:24},{numBlocks:14,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:16,dataCodewordsPerBlock:15},{numBlocks:14,dataCodewordsPerBlock:16}]}]},{infoBits:102084,versionNumber:24,alignmentPatternCenters:[6,28,54,80,106],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:117},{numBlocks:4,dataCodewordsPerBlock:118}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:45},{numBlocks:14,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:24},{numBlocks:16,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:30,dataCodewordsPerBlock:16},{numBlocks:2,dataCodewordsPerBlock:17}]}]},{infoBits:102881,versionNumber:25,alignmentPatternCenters:[6,32,58,84,110],errorCorrectionLevels:[{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:106},{numBlocks:4,dataCodewordsPerBlock:107}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:47},{numBlocks:13,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:24},{numBlocks:22,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:22,dataCodewordsPerBlock:15},{numBlocks:13,dataCodewordsPerBlock:16}]}]},{infoBits:110507,versionNumber:26,alignmentPatternCenters:[6,30,58,86,114],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:114},{numBlocks:2,dataCodewordsPerBlock:115}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:46},{numBlocks:4,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:28,dataCodewordsPerBlock:22},{numBlocks:6,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:33,dataCodewordsPerBlock:16},{numBlocks:4,dataCodewordsPerBlock:17}]}]},{infoBits:110734,versionNumber:27,alignmentPatternCenters:[6,34,62,90,118],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:122},{numBlocks:4,dataCodewordsPerBlock:123}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:22,dataCodewordsPerBlock:45},{numBlocks:3,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:23},{numBlocks:26,dataCodewordsPerBlock:24}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:15},{numBlocks:28,dataCodewordsPerBlock:16}]}]},{infoBits:117786,versionNumber:28,alignmentPatternCenters:[6,26,50,74,98,122],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:117},{numBlocks:10,dataCodewordsPerBlock:118}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:45},{numBlocks:23,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:24},{numBlocks:31,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:15},{numBlocks:31,dataCodewordsPerBlock:16}]}]},{infoBits:119615,versionNumber:29,alignmentPatternCenters:[6,30,54,78,102,126],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:116},{numBlocks:7,dataCodewordsPerBlock:117}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:21,dataCodewordsPerBlock:45},{numBlocks:7,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:23},{numBlocks:37,dataCodewordsPerBlock:24}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:15},{numBlocks:26,dataCodewordsPerBlock:16}]}]},{infoBits:126325,versionNumber:30,alignmentPatternCenters:[6,26,52,78,104,130],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:115},{numBlocks:10,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:47},{numBlocks:10,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:24},{numBlocks:25,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:23,dataCodewordsPerBlock:15},{numBlocks:25,dataCodewordsPerBlock:16}]}]},{infoBits:127568,versionNumber:31,alignmentPatternCenters:[6,30,56,82,108,134],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:13,dataCodewordsPerBlock:115},{numBlocks:3,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:46},{numBlocks:29,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:42,dataCodewordsPerBlock:24},{numBlocks:1,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:23,dataCodewordsPerBlock:15},{numBlocks:28,dataCodewordsPerBlock:16}]}]},{infoBits:133589,versionNumber:32,alignmentPatternCenters:[6,34,60,86,112,138],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:115}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:46},{numBlocks:23,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:24},{numBlocks:35,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:15},{numBlocks:35,dataCodewordsPerBlock:16}]}]},{infoBits:136944,versionNumber:33,alignmentPatternCenters:[6,30,58,86,114,142],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:115},{numBlocks:1,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:14,dataCodewordsPerBlock:46},{numBlocks:21,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:29,dataCodewordsPerBlock:24},{numBlocks:19,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:15},{numBlocks:46,dataCodewordsPerBlock:16}]}]},{infoBits:141498,versionNumber:34,alignmentPatternCenters:[6,34,62,90,118,146],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:13,dataCodewordsPerBlock:115},{numBlocks:6,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:14,dataCodewordsPerBlock:46},{numBlocks:23,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:44,dataCodewordsPerBlock:24},{numBlocks:7,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:59,dataCodewordsPerBlock:16},{numBlocks:1,dataCodewordsPerBlock:17}]}]},{infoBits:145311,versionNumber:35,alignmentPatternCenters:[6,30,54,78,102,126,150],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:121},{numBlocks:7,dataCodewordsPerBlock:122}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:47},{numBlocks:26,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:39,dataCodewordsPerBlock:24},{numBlocks:14,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:22,dataCodewordsPerBlock:15},{numBlocks:41,dataCodewordsPerBlock:16}]}]},{infoBits:150283,versionNumber:36,alignmentPatternCenters:[6,24,50,76,102,128,154],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:121},{numBlocks:14,dataCodewordsPerBlock:122}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:47},{numBlocks:34,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:46,dataCodewordsPerBlock:24},{numBlocks:10,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:15},{numBlocks:64,dataCodewordsPerBlock:16}]}]},{infoBits:152622,versionNumber:37,alignmentPatternCenters:[6,28,54,80,106,132,158],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:122},{numBlocks:4,dataCodewordsPerBlock:123}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:29,dataCodewordsPerBlock:46},{numBlocks:14,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:49,dataCodewordsPerBlock:24},{numBlocks:10,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:24,dataCodewordsPerBlock:15},{numBlocks:46,dataCodewordsPerBlock:16}]}]},{infoBits:158308,versionNumber:38,alignmentPatternCenters:[6,32,58,84,110,136,162],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:122},{numBlocks:18,dataCodewordsPerBlock:123}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:13,dataCodewordsPerBlock:46},{numBlocks:32,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:48,dataCodewordsPerBlock:24},{numBlocks:14,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:42,dataCodewordsPerBlock:15},{numBlocks:32,dataCodewordsPerBlock:16}]}]},{infoBits:161089,versionNumber:39,alignmentPatternCenters:[6,26,54,82,110,138,166],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:20,dataCodewordsPerBlock:117},{numBlocks:4,dataCodewordsPerBlock:118}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:40,dataCodewordsPerBlock:47},{numBlocks:7,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:43,dataCodewordsPerBlock:24},{numBlocks:22,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:15},{numBlocks:67,dataCodewordsPerBlock:16}]}]},{infoBits:167017,versionNumber:40,alignmentPatternCenters:[6,30,58,86,114,142,170],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:118},{numBlocks:6,dataCodewordsPerBlock:119}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:18,dataCodewordsPerBlock:47},{numBlocks:31,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:34,dataCodewordsPerBlock:24},{numBlocks:34,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:20,dataCodewordsPerBlock:15},{numBlocks:61,dataCodewordsPerBlock:16}]}]}]},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(0);function c(o,e,r,t){var c=o.x-e.x+r.x-t.x,s=o.y-e.y+r.y-t.y;if(0===c&&0===s)return{a11:e.x-o.x,a12:e.y-o.y,a13:0,a21:r.x-e.x,a22:r.y-e.y,a23:0,a31:o.x,a32:o.y,a33:1};var a=e.x-r.x,n=t.x-r.x,d=e.y-r.y,l=t.y-r.y,i=a*l-n*d,B=(c*l-n*s)/i,k=(a*s-c*d)/i;return{a11:e.x-o.x+B*e.x,a12:e.y-o.y+B*e.y,a13:B,a21:t.x-o.x+k*t.x,a22:t.y-o.y+k*t.y,a23:k,a31:o.x,a32:o.y,a33:1}}e.extract=function(o,e){for(var r,s,a=function(o,e,r,t){var s=c(o,e,r,t);return{a11:s.a22*s.a33-s.a23*s.a32,a12:s.a13*s.a32-s.a12*s.a33,a13:s.a12*s.a23-s.a13*s.a22,a21:s.a23*s.a31-s.a21*s.a33,a22:s.a11*s.a33-s.a13*s.a31,a23:s.a13*s.a21-s.a11*s.a23,a31:s.a21*s.a32-s.a22*s.a31,a32:s.a12*s.a31-s.a11*s.a32,a33:s.a11*s.a22-s.a12*s.a21}}({x:3.5,y:3.5},{x:e.dimension-3.5,y:3.5},{x:e.dimension-6.5,y:e.dimension-6.5},{x:3.5,y:e.dimension-3.5}),n=c(e.topLeft,e.topRight,e.alignmentPattern,e.bottomLeft),d=(s=a,{a11:(r=n).a11*s.a11+r.a21*s.a12+r.a31*s.a13,a12:r.a12*s.a11+r.a22*s.a12+r.a32*s.a13,a13:r.a13*s.a11+r.a23*s.a12+r.a33*s.a13,a21:r.a11*s.a21+r.a21*s.a22+r.a31*s.a23,a22:r.a12*s.a21+r.a22*s.a22+r.a32*s.a23,a23:r.a13*s.a21+r.a23*s.a22+r.a33*s.a23,a31:r.a11*s.a31+r.a21*s.a32+r.a31*s.a33,a32:r.a12*s.a31+r.a22*s.a32+r.a32*s.a33,a33:r.a13*s.a31+r.a23*s.a32+r.a33*s.a33}),l=t.BitMatrix.createEmpty(e.dimension,e.dimension),i=function(o,e){var r=d.a13*o+d.a23*e+d.a33;return{x:(d.a11*o+d.a21*e+d.a31)/r,y:(d.a12*o+d.a22*e+d.a32)/r}},B=0;B<e.dimension;B++)for(var k=0;k<e.dimension;k++){var u=i(k+.5,B+.5);l.set(k,B,o.get(Math.floor(u.x),Math.floor(u.y)))}return{matrix:l,mappingFunction:i}}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=function(o,e){return Math.sqrt(Math.pow(e.x-o.x,2)+Math.pow(e.y-o.y,2))};function c(o){return o.reduce(function(o,e){return o+e})}function s(o,e,r,c){var s,a,n,d,l=[{x:Math.floor(o.x),y:Math.floor(o.y)}],i=Math.abs(e.y-o.y)>Math.abs(e.x-o.x);i?(s=Math.floor(o.y),a=Math.floor(o.x),n=Math.floor(e.y),d=Math.floor(e.x)):(s=Math.floor(o.x),a=Math.floor(o.y),n=Math.floor(e.x),d=Math.floor(e.y));for(var B=Math.abs(n-s),k=Math.abs(d-a),u=Math.floor(-B/2),C=s<n?1:-1,m=a<d?1:-1,f=!0,w=s,P=a;w!==n+C;w+=C){var v=i?P:w,h=i?w:P;if(r.get(v,h)!==f&&(f=!f,l.push({x:v,y:h}),l.length===c+1))break;if((u+=k)>0){if(P===d)break;P+=m,u-=B}}for(var y=[],p=0;p<c;p++)l[p]&&l[p+1]?y.push(t(l[p],l[p+1])):y.push(0);return y}function a(o,e,r,t){var c,a=e.y-o.y,n=e.x-o.x,d=s(o,e,r,Math.ceil(t/2)),l=s(o,{x:o.x-n,y:o.y-a},r,Math.ceil(t/2)),i=d.shift()+l.shift()-1;return(c=l.concat(i)).concat.apply(c,d)}function n(o,e){var r=c(o)/c(e),t=0;return e.forEach(function(e,c){t+=Math.pow(o[c]-e*r,2)}),{averageSize:r,error:t}}function d(o,e,r){try{var t=a(o,{x:-1,y:o.y},r,e.length),c=a(o,{x:o.x,y:-1},r,e.length),s=a(o,{x:Math.max(0,o.x-o.y)-1,y:Math.max(0,o.y-o.x)-1},r,e.length),d=a(o,{x:Math.min(r.width,o.x+o.y)+1,y:Math.min(r.height,o.y+o.x)+1},r,e.length),l=n(t,e),i=n(c,e),B=n(s,e),k=n(d,e),u=Math.sqrt(l.error*l.error+i.error*i.error+B.error*B.error+k.error*k.error),C=(l.averageSize+i.averageSize+B.averageSize+k.averageSize)/4;return u+(Math.pow(l.averageSize-C,2)+Math.pow(i.averageSize-C,2)+Math.pow(B.averageSize-C,2)+Math.pow(k.averageSize-C,2))/C}catch(o){return 1/0}}function l(o,e){for(var r=Math.round(e.x);o.get(r,Math.round(e.y));)r--;for(var t=Math.round(e.x);o.get(t,Math.round(e.y));)t++;for(var c=(r+t)/2,s=Math.round(e.y);o.get(Math.round(c),s);)s--;for(var a=Math.round(e.y);o.get(Math.round(c),a);)a++;return{x:c,y:(s+a)/2}}function i(o,e,r,s,n){var l,i,B;try{l=function(o,e,r,s){var n=(c(a(o,r,s,5))/7+c(a(o,e,s,5))/7+c(a(r,o,s,5))/7+c(a(e,o,s,5))/7)/4;if(n<1)throw new Error("Invalid module size");var d=Math.round(t(o,e)/n),l=Math.round(t(o,r)/n),i=Math.floor((d+l)/2)+7;switch(i%4){case 0:i++;break;case 2:i--}return{dimension:i,moduleSize:n}}(s,r,n,o),i=l.dimension,B=l.moduleSize}catch(o){return null}var k=r.x-s.x+n.x,u=r.y-s.y+n.y,C=(t(s,n)+t(s,r))/2/B,m=1-3/C,f={x:s.x+m*(k-s.x),y:s.y+m*(u-s.y)},w=e.map(function(e){var r=(e.top.startX+e.top.endX+e.bottom.startX+e.bottom.endX)/4,s=(e.top.y+e.bottom.y+1)/2;if(o.get(Math.floor(r),Math.floor(s))){var a=[e.top.endX-e.top.startX,e.bottom.endX-e.bottom.startX,e.bottom.y-e.top.y+1];c(a);return{x:r,y:s,score:d({x:Math.floor(r),y:Math.floor(s)},[1,1,1],o)+t({x:r,y:s},f)}}}).filter(function(o){return!!o}).sort(function(o,e){return o.score-e.score});return{alignmentPattern:C>=15&&w.length?w[0]:f,dimension:i}}e.locate=function(o){for(var e=[],r=[],s=[],a=[],n=function(t){for(var n=0,d=!1,l=[0,0,0,0,0],i=function(e){var s=o.get(e,t);if(s===d)n++;else{l=[l[1],l[2],l[3],l[4],n],n=1,d=s;var i=c(l)/7,B=Math.abs(l[0]-i)<i&&Math.abs(l[1]-i)<i&&Math.abs(l[2]-3*i)<3*i&&Math.abs(l[3]-i)<i&&Math.abs(l[4]-i)<i&&!s,k=c(l.slice(-3))/3,u=Math.abs(l[2]-k)<k&&Math.abs(l[3]-k)<k&&Math.abs(l[4]-k)<k&&s;if(B){var C=e-l[3]-l[4],m=C-l[2],f={startX:m,endX:C,y:t};(w=r.filter(function(o){return m>=o.bottom.startX&&m<=o.bottom.endX||C>=o.bottom.startX&&m<=o.bottom.endX||m<=o.bottom.startX&&C>=o.bottom.endX&&l[2]/(o.bottom.endX-o.bottom.startX)<1.5&&l[2]/(o.bottom.endX-o.bottom.startX)>.5})).length>0?w[0].bottom=f:r.push({top:f,bottom:f})}if(u){var w,P=e-l[4],v=P-l[3];f={startX:v,y:t,endX:P};(w=a.filter(function(o){return v>=o.bottom.startX&&v<=o.bottom.endX||P>=o.bottom.startX&&v<=o.bottom.endX||v<=o.bottom.startX&&P>=o.bottom.endX&&l[2]/(o.bottom.endX-o.bottom.startX)<1.5&&l[2]/(o.bottom.endX-o.bottom.startX)>.5})).length>0?w[0].bottom=f:a.push({top:f,bottom:f})}}},B=-1;B<=o.width;B++)i(B);e.push.apply(e,r.filter(function(o){return o.bottom.y!==t&&o.bottom.y-o.top.y>=2})),r=r.filter(function(o){return o.bottom.y===t}),s.push.apply(s,a.filter(function(o){return o.bottom.y!==t})),a=a.filter(function(o){return o.bottom.y===t})},B=0;B<=o.height;B++)n(B);e.push.apply(e,r.filter(function(o){return o.bottom.y-o.top.y>=2})),s.push.apply(s,a);var k=e.filter(function(o){return o.bottom.y-o.top.y>=2}).map(function(e){var r=(e.top.startX+e.top.endX+e.bottom.startX+e.bottom.endX)/4,t=(e.top.y+e.bottom.y+1)/2;if(o.get(Math.round(r),Math.round(t))){var s=[e.top.endX-e.top.startX,e.bottom.endX-e.bottom.startX,e.bottom.y-e.top.y+1],a=c(s)/s.length;return{score:d({x:Math.round(r),y:Math.round(t)},[1,1,3,1,1],o),x:r,y:t,size:a}}}).filter(function(o){return!!o}).sort(function(o,e){return o.score-e.score}).map(function(o,e,r){if(e>4)return null;var t=r.filter(function(o,r){return e!==r}).map(function(e){return{x:e.x,y:e.y,score:e.score+Math.pow(e.size-o.size,2)/o.size,size:e.size}}).sort(function(o,e){return o.score-e.score});if(t.length<2)return null;var c=o.score+t[0].score+t[1].score;return{points:[o].concat(t.slice(0,2)),score:c}}).filter(function(o){return!!o}).sort(function(o,e){return o.score-e.score});if(0===k.length)return null;var u=function(o,e,r){var c,s,a,n,d,l,i,B=t(o,e),k=t(e,r),u=t(o,r);return k>=B&&k>=u?(d=(c=[e,o,r])[0],l=c[1],i=c[2]):u>=k&&u>=B?(d=(s=[o,e,r])[0],l=s[1],i=s[2]):(d=(a=[o,r,e])[0],l=a[1],i=a[2]),(i.x-l.x)*(d.y-l.y)-(i.y-l.y)*(d.x-l.x)<0&&(d=(n=[i,d])[0],i=n[1]),{bottomLeft:d,topLeft:l,topRight:i}}(k[0].points[0],k[0].points[1],k[0].points[2]),C=u.topRight,m=u.topLeft,f=u.bottomLeft,w=i(o,s,C,m,f),P=[];w&&P.push({alignmentPattern:{x:w.alignmentPattern.x,y:w.alignmentPattern.y},bottomLeft:{x:f.x,y:f.y},dimension:w.dimension,topLeft:{x:m.x,y:m.y},topRight:{x:C.x,y:C.y}});var v=l(o,C),h=l(o,m),y=l(o,f),p=i(o,s,v,h,y);return p&&P.push({alignmentPattern:{x:p.alignmentPattern.x,y:p.alignmentPattern.y},bottomLeft:{x:y.x,y:y.y},topLeft:{x:h.x,y:h.y},topRight:{x:v.x,y:v.y},dimension:p.dimension}),0===P.length?null:P}}]).default});; const f = module.exports && (module.exports.default || module.exports); return typeof f === 'function' ? f : null; })();
// Cada cuadro: HTF1|<tipo><compresión>|<huella>|<i>|<n>|<datos>  ·  tipo r = solicitud, s = firmada  ·  compresión z = deflate, n = sin comprimir
// huella = SHA-256 del JSON (16 hex) = CÓDIGO DE CONTROL que se muestra en las dos pantallas.
const QRX = { chunk: 280, maxFrames: 120, maxJson: 120000 };
const qrCode16 = h => h.toUpperCase().match(/.{4}/g).join('-');
const b64uEnc = u => { let t = ''; for (let i = 0; i < u.length; i += 0x8000) t += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const b64uDec = t => { t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; const b = atob(t), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
async function inflateCapped(u, max) { // descomprime con tope: una "bomba de compresión" se corta antes de llenar la memoria
  const r = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { try { await r.cancel(); } catch { } throw new Error('El QR trae más datos de los permitidos. Se descartó.'); } parts.push(value); }
  return cat(...parts);
}
async function qrPack(kind, text) {
  const raw = utf8(text); need(raw.length <= QRX.maxJson, 'El archivo es demasiado grande para pasarlo por QR. Usá el archivo (pendrive).');
  let body = raw, z = 'n';
  if (typeof CompressionStream === 'function') { try { const c = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); if (c.length < raw.length) { body = c; z = 'z'; } } catch { } }
  const h = hex(sha256(raw)).slice(0, 16), d = b64uEnc(body), n = Math.ceil(d.length / QRX.chunk);
  need(n <= QRX.maxFrames, 'Hacen falta demasiados cuadros de QR. Usá el archivo (pendrive).');
  return { h, code: qrCode16(h), n, frames: Array.from({ length: n }, (_, i) => ['HTF1', kind + z, h, i + 1, n, d.slice(i * QRX.chunk, (i + 1) * QRX.chunk)].join('|')) };
}
function qrCollector(kind) {
  let meta = null, parts = new Map();
  return {
    get got() { return parts.size; }, get n() { return meta ? meta.n : 0; }, get code() { return meta ? qrCode16(meta.h) : ''; },
    add(t) {
      const m = /^HTF1\|([rs])([nz])\|([0-9a-f]{16})\|(\d{1,3})\|(\d{1,3})\|([A-Za-z0-9_-]{1,400})$/.exec(String(t || ''));
      if (!m) return 'ajeno'; if (m[1] !== kind) return 'tipo';
      const i = +m[4], n = +m[5]; if (!(n >= 1 && n <= QRX.maxFrames && i >= 1 && i <= n)) return 'ajeno';
      if (!meta || meta.h !== m[3] || meta.n !== n || meta.z !== m[2]) { meta = { h: m[3], n, z: m[2] }; parts = new Map(); }
      if (parts.has(i) && parts.get(i) !== m[6]) { meta = null; parts = new Map(); return 'ajeno'; }
      parts.set(i, m[6]); return parts.size === n ? 'listo' : 'ok';
    },
    async text() {
      need(meta && parts.size === meta.n, 'Faltan cuadros del QR.');
      let u = b64uDec(Array.from({ length: meta.n }, (_, i) => parts.get(i + 1)).join(''));
      need(u.length <= QRX.maxJson, 'El QR trae más datos de los permitidos.');
      if (meta.z === 'z') { need(typeof DecompressionStream === 'function', 'Este navegador no puede descomprimir el QR.'); u = await inflateCapped(u, QRX.maxJson); }
      need(hex(sha256(u)).slice(0, 16) === meta.h, 'El código de control no coincide: el QR llegó dañado o alterado. No se usó.');
      return new TextDecoder('utf-8', { fatal: true }).decode(u);
    }
  };
}
const QRT = { timers: new Set(), cam: null };
function drawQrPlain(x, text, size) { // QR clásico (módulos cuadrados + 4 módulos de margen): lo más fácil de leer para una cámara
  const qr = qrcode(0, 'M'); qr.addData(text); qr.make(); const n = qr.getModuleCount(), m = Math.floor(size / (n + 8)), o = Math.floor((size - m * n) / 2);
  x.fillStyle = '#fff'; x.fillRect(0, 0, size, size); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) x.fillRect(o + c * m, o + r * m, m, m);
}
function qrHalt() { for (const t of QRT.timers) clearTimeout(t); QRT.timers.clear(); if (QRT.cam) { try { QRT.cam(); } catch { } QRT.cam = null; } }
function qrShow(host, pk, label) { // muestra el QR (animado si son varios cuadros) en ESTA pantalla
  host.innerHTML = '<div class="qrx"><canvas width="640" height="640"></canvas><div class="qrc">Código de control <b>' + pk.code + '</b></div><div class="mini qri"></div>' +
    (pk.n > 1 ? '<div class="row"><button class="qs" type="button">Más lento</button><button class="qp" type="button">Pausa</button><button class="qf" type="button">Más rápido</button></div>' : '') + '<div class="mini">' + esc(label) + '</div></div>';
  const cv = host.querySelector('canvas'), x = cv.getContext('2d'), info = host.querySelector('.qri'); let i = 0, ms = 500, t = null, paused = false;
  const draw = () => { drawQrPlain(x, pk.frames[i], 640); info.textContent = pk.n > 1 ? 'Cuadro ' + (i + 1) + ' de ' + pk.n + ' · se repiten solos hasta que la otra cámara los lea todos' : 'Un solo cuadro'; };
  const tick = () => { QRT.timers.delete(t); draw(); if (pk.n > 1 && !paused) { i = (i + 1) % pk.n; t = setTimeout(tick, ms); QRT.timers.add(t); } };
  tick();
  if (pk.n > 1) {
    host.querySelector('.qs').onclick = () => { ms = Math.min(1500, ms + 150); };
    host.querySelector('.qf').onclick = () => { ms = Math.max(200, ms - 150); };
    host.querySelector('.qp').onclick = e => { paused = !paused; e.target.textContent = paused ? 'Seguir' : 'Pausa'; if (!paused) tick(); else { clearTimeout(t); QRT.timers.delete(t); } };
  }
}
function qrScan(host, kind, onText) { // lee el QR con la cámara de ESTE dispositivo
  host.innerHTML = '<div class="qrx"><video playsinline muted></video><div class="meter"><i></i></div><div class="status qo">Pidiendo permiso para la cámara…</div><div class="row"><button class="qx" type="button">Detener cámara</button></div></div>';
  const v = host.querySelector('video'), o = host.querySelector('.qo'), bar = host.querySelector('.meter i'), col = qrCollector(kind), cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
  let stream = null, raf = 0, last = 0, busy = false, alive = true;
  const stop = () => { alive = false; cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; v.srcObject = null; };
  qrHalt(); QRT.cam = stop; host.querySelector('.qx').onclick = () => { stop(); o.className = 'status qo'; o.textContent = 'Cámara detenida.'; };
  const msg = (c, m) => { o.className = 'status qo ' + c; o.textContent = m; };
  (async () => {
    try { need(jsQR, 'Falta el lector de QR.'); need(navigator.mediaDevices && navigator.mediaDevices.getUserMedia, 'Este navegador no da acceso a la cámara.'); stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); }
    catch (e) { msg('err', 'No se pudo abrir la cámara: ' + (e && e.name === 'NotAllowedError' ? 'permiso denegado (permitila en el aviso del navegador).' : (e && (e.message || e.name)) || 'error')); return; }
    if (!alive) { stream.getTracks().forEach(t => t.stop()); return; }
    v.srcObject = stream; try { await v.play(); } catch { }
    msg('', 'Apuntá la cámara al QR de la otra pantalla (a 20–40 cm, sin reflejos)…');
    const loop = async ts => {
      if (!alive) return; raf = requestAnimationFrame(loop);
      if (busy || ts - last < 80 || v.readyState < 2 || !v.videoWidth) return; last = ts;
      const sc = Math.min(1, 900 / Math.max(v.videoWidth, v.videoHeight)); cv.width = v.videoWidth * sc | 0; cv.height = v.videoHeight * sc | 0;
      x.drawImage(v, 0, 0, cv.width, cv.height); const im = x.getImageData(0, 0, cv.width, cv.height);
      let r = null; try { r = jsQR(im.data, im.width, im.height, { inversionAttempts: 'dontInvert' }); } catch { } if (!r || !r.data) return;
      const st = col.add(r.data);
      if (st === 'tipo') { msg('err', kind === 'r' ? 'Ese QR es de una transacción FIRMADA: va en «Transmitir firmada».' : 'Ese QR es una SOLICITUD sin firmar: va en «Firmar sin conexión».'); return; }
      if (st === 'ajeno') return;
      bar.style.width = (100 * col.got / col.n) + '%'; bar.style.background = '#2f9a2f'; msg('', 'Leídos ' + col.got + ' de ' + col.n + ' cuadros · código ' + col.code);
      if (st === 'listo') { busy = true; stop(); try { const t = await col.text(); msg('ok', '✓ QR completo. Código de control ' + col.code + ': tiene que ser IGUAL al de la otra pantalla.'); onText(t, col.code); } catch (e) { msg('err', e.message); } }
    };
    raf = requestAnimationFrame(loop);
  })();
}
const REQS = new Set(); // huellas de las solicitudes creadas en esta sesión (para reconocer su firmada al volver)
const reqHash = r => hex(sha256(utf8(JSON.stringify(r, null, 2))));

function openSignTool() {
  const n = el('<div class="send"><div class="mini">Esta herramienta <b>no usa internet</b>. Abrila en el dispositivo sin conexión, abrí la solicitud, verificá lo que vas a firmar y escribí tu contraseña de ENVÍO. Se genera un archivo firmado para transmitir desde un dispositivo con internet.</div>' +
    '<label class="l">1 · Abrí la solicitud (solicitud-….json) o escaneá su QR</label><input type="file" class="rf" accept=".json,application/json,text/plain"><div class="row" style="margin-top:8px"><button class="rqs" type="button">📷 Escanear QR de la solicitud</button></div><div class="rqh"></div>' +
    '<details class="paste"><summary>¿No tenés el archivo? Pegá el texto</summary><textarea class="rt" autocomplete="off" spellcheck="false" placeholder=\'{"htf":"unsigned",…}\'></textarea><div class="row"><button class="rg" type="button">Leer lo pegado</button></div></details>' +
    '<div class="status ro"></div><div class="rp"></div><div class="rs"></div><div class="row"><button class="primary rk hidden" disabled>Firmar</button></div><div class="rr"></div></div>');
  openModal('Firmar sin conexión', n); const q = s2 => n.querySelector(s2);
  let req = null, sf = null, busy = false, armed = () => false; const out = (c, m) => { q('.ro').className = 'status ro ' + c; q('.ro').textContent = m; };
  const doRead = txt => {
    try {
      req = readReq(txt); const d = describeReq(req);
      q('.rp').innerHTML = '<div class="mini">Creada: ' + esc(req.created || '?') + ' · Desde: ' + esc(req.from) + '</div>' + confirmBox(d, true);
      const age = (Date.now() - Date.parse(String(req.created || '').replace(' ', 'T') + 'Z')) / 3600000;
      sf = secretForm(q('.rs'), null, remembered()); out('ok', '✓ Solicitud abierta. Esto es lo que se va a firmar (leído de los datos, no de un texto del archivo). Verificalo y marcá la casilla.' + (age > 24 ? ' ⚠ Tiene más de 24 h: si falla al transmitir, creá una nueva.' : ''));
      q('.rk').classList.remove('hidden'); armed = armConfirm(n, q('.rk'), d.to, true);
    } catch (e) { req = null; sf = null; q('.rp').textContent = ''; q('.rs').textContent = ''; q('.rk').classList.add('hidden'); out('err', e.message); }
  };
  q('.rf').onchange = async e => { try { const t = await readFileText(e.target.files[0]); if (t != null) doRead(t); } catch (er) { out('err', er.message); } e.target.value = ''; };
  q('.rg').onclick = () => doRead(q('.rt').value);
  q('.rqs').onclick = () => qrScan(q('.rqh'), 'r', t => doRead(t));
  q('.rk').onclick = async () => {
    if (busy || !req || !armed()) return; busy = true; q('.rk').disabled = true; let K = null;
    try {
      out('', 'Abriendo tu clave… (puede tardar unos segundos)'); K = await sf.collect(); const sg = signReq(req, K); wipeK(K); K = null; sf.clear();
      const f = { htf: 'signed', v: 1, net: req.net, fam: req.fam, signed: ago(), txid: sg.txid, payload: sg.payload, req }, txt = JSON.stringify(f, null, 2), fn = 'firmada-' + req.net + '-' + Date.now() + '.json';
      download(fn, txt); q('.rk').classList.add('hidden'); q('.rs').textContent = '';
      out('ok', '✓ Firmada. Todavía NO se envió. ID de la transacción: ' + sg.txid);
      q('.rr').innerHTML = '<div class="mini">Se descargó <b>' + esc(fn) + '</b>. Llevalo a un dispositivo con internet y usá “Transmitir firmada” → “Abrir archivo”.</div><details class="paste"><summary>Ver / copiar el texto</summary><textarea readonly class="out" rows="6">' + esc(txt) + '</textarea></details><div class="row"><button class="primary rqb" type="button">📱 Mostrar la firmada como QR</button></div><div class="rqo"></div>'; const rq = req; req = null;
      q('.rqh').textContent = '';
      q('.rqb').onclick = async () => { try { const pk = await qrPack('s', txt); q('.rqb').classList.add('hidden'); qrShow(q('.rqo'), pk, 'Transacción FIRMADA · ' + NET[rq.net].label + '. En el dispositivo CON internet: «Transmitir firmada» → «Escanear QR».'); } catch (e) { out('err', e.message); } };
    } catch (e) { wipeK(K); out('err', e.message); q('.rk').disabled = !armed(); }
    busy = false;
  };
}
function openBroadcastTool() {
  const n = el('<div class="send"><div class="mini">Necesita internet. Abrí un archivo <b>firmada-….json</b> (creado en “Firmar sin conexión”) y lo envía a la red. No usa ninguna clave.</div>' +
    '<label class="l">1 · Abrí el archivo firmado o escaneá su QR</label><input type="file" class="bf" accept=".json,application/json,text/plain"><div class="row" style="margin-top:8px"><button class="bqs" type="button">📷 Escanear QR de la firmada</button></div><div class="bqh"></div>' +
    '<details class="paste"><summary>¿No tenés el archivo? Pegá el texto</summary><textarea class="bt" autocomplete="off" spellcheck="false" placeholder=\'{"htf":"signed",…}\'></textarea><div class="row"><button class="bg" type="button">Leer lo pegado</button></div></details>' +
    '<div class="status bo"></div><div class="bp"></div><div class="row"><button class="primary bk hidden">Transmitir a la red</button></div></div>');
  openModal('Transmitir transacción firmada', n); const q = s2 => n.querySelector(s2);
  let sg = null, busy = false; const out = (c, m) => { q('.bo').className = 'status bo ' + c; q('.bo').textContent = m; };
  const doRead = txt => {
    try {
      const f = JSON.parse(txt); need(f && f.htf === 'signed' && f.v === 1 && NET[f.net] && NET[f.net].fam === f.fam && f.payload && f.req, 'No es un archivo firmado de HTF Cartera.');
      const d = describeReq(f.req); payloadMatches(f); sg = f;
      q('.bp').innerHTML = '<div class="mini">Resumen según la solicitud original · Firmada: ' + esc(f.signed || '?') + '<br>ID: ' + esc(f.txid) + '</div>' + confirmBox(d);
      out('ok', '✓ Archivo abierto. ' + (REQS.has(reqHash(f.req)) ? 'Corresponde a la solicitud que creaste en esta sesión.' : '⚠ No es una solicitud creada en esta sesión: revisá destino y monto con más cuidado.') + ' Si algo no coincide con lo que firmaste, NO transmitas.'); q('.bk').classList.remove('hidden'); q('.bk').disabled = true; q('.okc').onchange = e => { q('.bk').disabled = !e.target.checked; };
    } catch (e) { sg = null; q('.bp').textContent = ''; q('.bk').classList.add('hidden'); out('err', e.message.startsWith('Unexpected') || e.name === 'SyntaxError' ? 'Eso no es un archivo firmado válido (JSON ilegible).' : e.message); }
  };
  q('.bf').onchange = async e => { try { const t = await readFileText(e.target.files[0]); if (t != null) doRead(t); } catch (er) { out('err', er.message); } e.target.value = ''; };
  q('.bg').onclick = () => doRead(q('.bt').value);
  q('.bqs').onclick = () => qrScan(q('.bqh'), 's', t => doRead(t));
  q('.bk').onclick = async () => {
    if (busy || !sg) return; busy = true; q('.bk').disabled = true;
    try { out('', 'Enviando…'); const r = await broadcast(sg); q('.bk').classList.add('hidden'); out('ok', '✓ Transmitida. ID: ' + r.txid); q('.bp').innerHTML = explorerLink(NET[sg.net], r.txid) + '<div class="mini">Puede tardar unos segundos o minutos en confirmarse.</div>'; sg = null; }
    catch (e) { out('err', e.message); q('.bk').disabled = false; }
    busy = false;
  };
}
for (const [i, f] of [['tVer', openVerify], ['tSign', openSignTool], ['tSign2', openSignTool], ['tBc', openBroadcastTool], ['tBc2', openBroadcastTool]]) $(i).onclick = f;

// ================= Bóveda recordada en esta app (solo el texto CIFRADO) =================
const RK = 'htf.cartera.v1';
function remember(text, n) { try { localStorage.setItem(RK, JSON.stringify({ text, n })); } catch { } }
function remembered() { try { const r = JSON.parse(localStorage.getItem(RK) || 'null'); return r && r.text ? r.text : null; } catch { return null; } }
function forget() { try { localStorage.removeItem(RK); } catch { } }
(function () {
  let r = null; try { r = JSON.parse(localStorage.getItem(RK) || 'null'); } catch { }
  const showPick = on => { $('vPick').classList.toggle('hidden', !on); $('vSaved').classList.toggle('hidden', on); };
  if (r && r.text) { $('vTxt').value = r.text; $('uN').value = String(r.n || 1); $('uRem').checked = true; showPick(false); vSync(); }
  $('vForget').onclick = () => { forget(); $('vTxt').value = ''; $('uRem').checked = false; showPick(true); vSync(); };
  const st = $('strip'); for (const k of ['bsc', 'eth', 'arb', 'base', 'op', 'pol', 'tron', 'btc', 'ltc', 'sol', 'xrp', 'xlm', 'near', 'ton', 'sui', 'apt', 'zec', 'usdt', 'usdc', 'xmr']) st.insertAdjacentHTML('beforeend', lgImg(k));
})();

document.addEventListener('click', async e => { const b = e.target.closest('[data-copy]'); if (!b) return; const old = b.textContent; try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Enlace copiado ✓'; } catch { b.textContent = 'No se pudo copiar'; } setTimeout(() => b.textContent = old, 1600); });

// ================= Autotest al abrir =================
(async () => {
  const f = [];
  try {
    const s1 = ecdsaSign(fromHex('00'.repeat(31) + '01'), sha256(utf8('Satoshi Nakamoto')));
    if (s1.r.toString(16).padStart(64, '0') !== '934b1ea10a4b3c1757e2b0c017d0b6143ce3c9a7e6a4a49860d7a6ab210ee3d8' || s1.s.toString(16).padStart(64, '0') !== '2442ce9d2b916064108014783e923ec36b49743e2ffa1c4496f01a512aafd9e5') f.push('ECDSA');
    if (hex(ed25519Sign(fromHex('9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60'), new Uint8Array(0))) !== 'e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e06522490155' + '5fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b') f.push('Ed25519');
    const tx = evmSignLegacy(fromHex('4c0883a69102937d6231471b5dbb6204fe5129617082792ae468d01a3f362318'), { nonce: 0, gasPrice: 3000000000n, gasLimit: 21000, to: '0x2c7536E3605D9C16a7a3D7b1898e529396a65c23', value: 10n ** 18n, data: new Uint8Array(0), chainId: 56 });
    if (tx.raw !== '0xf86c8084b2d05e00825208942c7536e3605d9c16a7a3d7b1898e529396a65c23880de0b6b3a7640000808193a062cce852990186e6632d1c869ddf1098e2f00e1ccbc2a36f14f33b0d29dcc74da024812881f3ca969e12869ef535324be5da2175994215f5d84e3fa8e3f8390bb8') f.push('tx EVM');
    if (hex(await mnemonicToSeed('abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about', crypto.subtle, 'TREZOR')) !== 'c55257c360c07c72029aebc1b53c05ed0362ada38ead3e3e9efa3708e53495531f09a6987599d18264c1e1c92f2cf141630c7a3c4ab7c81b2f001698e7463b04') f.push('BIP39');
    if (!evmCheckAddr('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed') || evmCheckAddr('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAeD')) f.push('EIP-55');
    for (const [id, L] of Object.entries(TOK)) for (const [s, a] of L) if (a !== checksum(a.slice(2).toLowerCase())) f.push('contrato ' + id + ' ' + s);
    tronAddrBytes(TRON_USDT);
    for (const [s, m] of SOL_TOK) if (b58decode(m).length !== 32) f.push('mint ' + s);
    for (const [s, c] of TRON_TOK) tronAddrBytes(c);
    for (const [s, c] of APT_TOK) if (!/^0x[0-9a-f]{64}$/.test(c)) f.push('Aptos ' + s);
    if (fmtUnits(parseUnits('12.345678', 6), 6) !== '12.345678') f.push('unidades');
    { const xk = xmrKeys(fromHex('77916d0cd56ed1920aef6ca56d8a41bac915b68e4c46a589e0956e27a7b77404')); if (xmrAddress(xk) !== '4AX6hSULkesCJAwNUz6Vsi4C5BzYoBssv8fM6rEUNdzYUMQb93TV3nu6UHMnEQLiPjZFHs8D94iLf3FVKgQFpDmFHW8UcqJ' || xmrSubaddress(xk, 1, 0) !== '8A9aQKYvCRaj7TwZ7nhXFKTk7KC9EG7mo1QA4bintBLiHAswpWRtex1VWVK4pCt2SqHLn3uWFtqqEBx5SAymYwuoRzePC53' || xmrCheckAddr('4AX6hSULkesCJAwNUz6Vsi4C5BzYoBssv8fM6rEUNdzYUMQb93TV3nu6UHMnEQLiPjZFHs8D94iLf3FVKgQFpDmFHW8UcqK')) f.push('Monero'); }
  } catch (e) { f.push('error: ' + e.message); }
  const b = $('bTest');
  if (f.length) { b.textContent = '✗ AUTOTEST FALLÓ: ' + f.join(', '); b.className = 'badge bad'; return; }
  b.textContent = '✓ Autotest cripto OK'; b.className = 'badge ok';
  for (const i of ['vGo', 'wGo']) $(i).disabled = false;
})();

// Selector de archivos en español: botón "Elegir archivo…" + arrastrar y soltar (el archivo se lee solo al elegirlo)
(function(){
  var NONE='Ningún archivo seleccionado', HINT='…o arrastralo y soltalo acá';
  function fix(r){
    (r||document).querySelectorAll('input[type=file]:not([data-ff]):not([hidden])').forEach(function(inp){
      inp.setAttribute('data-ff','1'); inp.classList.add('ffin');
      var w=document.createElement('span'); w.className='ffw'; w.tabIndex=0;
      var b=document.createElement('button'); b.type='button'; b.className='ffb'; b.textContent='Abrir archivo…';
      var n=document.createElement('span'); n.className='ffn'; n.textContent=HINT;
      w.appendChild(b); w.appendChild(n); inp.insertAdjacentElement('afterend',w);
      b.addEventListener('click',function(){ inp.click(); });
      w.addEventListener('keydown',function(e){ if(e.target===w&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); inp.click(); } });
      inp.addEventListener('change',function(){ var f=inp.files&&inp.files[0]; if(f){ n.textContent='✓ '+f.name; n.classList.add('on'); } });
      ['dragenter','dragover'].forEach(function(t){ w.addEventListener(t,function(e){ e.preventDefault(); w.classList.add('drag'); }); });
      ['dragleave','drop'].forEach(function(t){ w.addEventListener(t,function(){ w.classList.remove('drag'); }); });
      w.addEventListener('drop',function(e){
        e.preventDefault(); e.stopPropagation();
        var fl=e.dataTransfer&&e.dataTransfer.files; if(!fl||!fl.length) return;
        try{ inp.files=fl; }catch(_){ return; }
        inp.dispatchEvent(new Event('change',{bubbles:true}));
      });
    });
  }
  // Soltar un archivo fuera de una zona NO debe abrirlo en la pestaña (se perdería la sesión)
  ['dragover','drop'].forEach(function(t){ window.addEventListener(t,function(e){ if(e.dataTransfer&&e.dataTransfer.types&&Array.prototype.indexOf.call(e.dataTransfer.types,'Files')>=0) e.preventDefault(); }); });
  fix(document);
  new MutationObserver(function(){ fix(document); }).observe(document.body,{childList:true,subtree:true});
})();

