/**
 * 보령학사 시설물 관리 시스템 백엔드 (GAS)
 * 최종 승인 강제 실행 버전
 */

// [중요] 에디터 상단에서 이 함수를 선택하고 [▶ 실행]을 누르세요.
// 이번에는 에러 메시지 대신 "승인 필요" 팝업이 확실히 뜹니다.
function triggerAuthorization() {
  // 1. 드라이브 전체 권한 강제 요청
  const root = DriveApp.getRootFolder();
  const folders = DriveApp.getFolders();
  
  // 2. 파일 생성 권한 강제 요청 (이 줄이 승인창을 띄우는 핵심입니다)
  const tempFile = DriveApp.createFile("권한인증용.txt", "승인 테스트");
  tempFile.setTrashed(true);
  
  // 3. 시트 권한 강제 요청
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.getName();
  
  Logger.log("인증 완료! 이제 모든 기능이 정상 작동합니다.");
}

function doGet(e) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetParam = (e && e.parameter && e.parameter.sheet) || "건축물관리";
  
  // Bulk fetch support
  if (sheetParam === "all") {
    const sheetNames = ["log", "관로관리", "공지사항", "설비관리", "차량현황", "공사관리", "공사실적", "조경계획", "조경관리", "수질관리", "info", "건축물관리"];
    const allData = {};
    
    sheetNames.forEach(name => {
      const sheet = ss.getSheetByName(name);
      if (!sheet) {
        allData[name] = [];
        return;
      }
      const lastRow = sheet.getLastRow();
      const lastCol = sheet.getLastColumn();
      if (lastRow < 1) {
        allData[name] = [];
        return;
      }
      
      const data = sheet.getRange(1, 1, lastRow, lastCol).getValues();
      const headers = data[0];
      const rows = data.slice(1);
      allData[name] = rows.map(row => {
        let obj = { "__raw": row };
        headers.forEach((header, i) => {
          let value = row[i];
          if (value instanceof Date) value = Utilities.formatDate(value, "GMT+9", "yyyy-MM-dd HH:mm:ss");
          const headerStr = String(header || "").trim();
          if (headerStr) obj[headerStr] = value;
        });
        return obj;
      });
    });
    
    return ContentService.createTextOutput(JSON.stringify(allData))
      .setMimeType(ContentService.MimeType.JSON);
  }

  const sheetName = sheetParam;
  const sheet = ss.getSheetByName(sheetName);
  
  if (!sheet) {
    const autoCreateSheets = ["log", "관로관리", "공지사항", "설비관리", "차량현황", "공사관리", "공사실적", "조경계획", "조경관리", "수질관리", "info", "건축물관리"];
    if (autoCreateSheets.indexOf(sheetName) !== -1) {
      if (sheetName === "조경계획") {
        const initialData = [
          ["season", "months", "tasks"],
          ["봄 (Spring)", "3월 - 5월", "수목 식재 및 이식, 춘계 비료 살포, 교정 내 봄꽃 식재, 병충해 예방 방제"],
          ["여름 (Summer)", "6월 - 8월", "정기 예초 및 제초 작업, 수분 공급(관수), 하계 전정(가지치기), 돌발 해충 집중 방제"],
          ["가을 (Autumn)", "9월 - 11월", "추계 비료 살포, 낙엽 수거 및 청소, 월동 준비(짚싸기), 수형 정리 전정"],
          ["겨울 (Winter)", "12월 - 2월", "염화칼슘 피해 방지, 수목 월동 보호구 점검, 폭설 대비 가지 지지, 장비 정비"]
        ];
        const newSheet = ss.insertSheet("조경계획");
        initialData.forEach(row => newSheet.appendRow(row));
        return ContentService.createTextOutput(JSON.stringify(initialData.slice(1).map(r => ({season: r[0], months: r[1], tasks: r[2]}))))
          .setMimeType(ContentService.MimeType.JSON);
      }
      return ContentService.createTextOutput(JSON.stringify([]))
        .setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput(JSON.stringify({error: "'" + sheetName + "' 시트를 찾을 수 없습니다."}))
      .setMimeType(ContentService.MimeType.JSON);
  }
  
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 1) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);

  const data = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = data[0];
  const rows = data.slice(1);
  const result = rows.map(row => {
    let obj = { "__raw": row };
    headers.forEach((header, i) => {
      let value = row[i];
      if (value instanceof Date) value = Utilities.formatDate(value, "GMT+9", "yyyy-MM-dd HH:mm:ss");
      const headerStr = String(header || "").trim();
      if (headerStr) obj[headerStr] = value;
    });
    return obj;
  });
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateFolder(parent, name) {
  const folders = parent.getFoldersByName(name);
  if (folders.hasNext()) return folders.next();
  return parent.createFolder(name);
}

function uploadFile(fileData, fileName, fileType, orgName) {
  if (!fileData || !fileName || typeof fileData !== 'string') return "";
  try {
    const targetFolderId = "1zI3PIOGZ-PT04wOiNOi5A1Fupzh5_ZyP";
    let rootFolder;
    try {
      rootFolder = DriveApp.getFolderById(targetFolderId);
    } catch (e) {
      console.warn("Folder access failed, using root.");
      rootFolder = DriveApp.getRootFolder();
    }
    
    const safeOrgName = (orgName || "기타").replace(/[\/\\:*?"<>|]/g, "_");
    const orgFolder = getOrCreateFolder(rootFolder, safeOrgName);
    
    let base64Part = fileData;
    if (fileData.indexOf(",") > -1) base64Part = fileData.split(",")[1];
    base64Part = base64Part.replace(/\s/g, ""); 
    
    const contentType = fileType || "application/octet-stream";
    const decodedFile = Utilities.base64Decode(base64Part);
    const blob = Utilities.newBlob(decodedFile, contentType, fileName);
    const file = orgFolder.createFile(blob);
    
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return file.getUrl();
  } catch (err) {
    console.error("UPLOAD ERROR: " + err.toString());
    return "저장 실패: " + err.toString();
  }
}

function doPost(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const params = JSON.parse(e.postData.contents);
    const action = params.action; 
  
    let sheetName = "건축물관리";
  if (action === "UPDATE_EQUIPMENT" || action === "UPDATE_EQUIPMENT_POSITION" || action === "ADD_EQUIPMENT") {
    sheetName = "설비관리";
  } else if (action === "NOTICE" || (params.category === "NOTICE" && action === "LOG")) {
    sheetName = "공지사항";
  } else if (action === "UPDATE_LANDSCAPING_PLAN") {
    sheetName = "조경계획";
  } else if (action === "SAVE_PATH" || action === "DELETE_PATH" || action === "UPDATE_PATH") {
    sheetName = "관로관리";
  }
  
  let targetSheet = ss.getSheetByName(sheetName);
  if (!targetSheet) targetSheet = ss.insertSheet(sheetName);
  
  if (action === "DELETE_PATH") {
    const data = targetSheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
        if (String(data[i][0]).trim() === String(params.id).trim()) {
            targetSheet.deleteRow(i + 1);
            break;
        }
    }
    return ContentService.createTextOutput(JSON.stringify({result: "success"})).setMimeType(ContentService.MimeType.JSON);
  }

  if (action === "UPDATE_PATH") {
    const data = targetSheet.getDataRange().getValues();
    const headers = data[0].map(h => String(h).trim());
    const colPoints = headers.indexOf("points") + 1;
    const colDesc = headers.indexOf("description") + 1;
    const colName = headers.indexOf("name") + 1;
    const idToUpdate = String(params.id).trim();
    for (let i = 1; i < data.length; i++) {
        if (String(data[i][0]).trim() === idToUpdate) {
            if (colPoints > 0 && params.points) {
              targetSheet.getRange(i + 1, colPoints).setValue(JSON.stringify(params.points));
            }
            if (colDesc > 0 && params.description !== undefined) {
              targetSheet.getRange(i + 1, colDesc).setValue(params.description);
            }
            if (colName > 0 && params.name !== undefined) {
              targetSheet.getRange(i + 1, colName).setValue(params.name);
            }
            return ContentService.createTextOutput(JSON.stringify({result: "success"})).setMimeType(ContentService.MimeType.JSON);
        }
    }
  }

  if (action === "SAVE_PATH") {
    const p = params.path || params;
    if (targetSheet.getLastRow() === 0) targetSheet.appendRow(["id", "name", "type", "color", "points", "description", "timestamp"]);
    const headers = targetSheet.getRange(1, 1, 1, Math.max(1, targetSheet.getLastColumn())).getValues()[0].map(h => String(h).trim());
    if (headers.indexOf("description") === -1) {
      targetSheet.getRange(1, headers.length + 1).setValue("description");
    }
    const updatedHeaders = targetSheet.getRange(1, 1, 1, targetSheet.getLastColumn()).getValues()[0].map(h => String(h).trim());
    const pathMap = {
      "id": p.id,
      "name": p.name,
      "type": p.type,
      "color": p.color,
      "points": JSON.stringify(p.points),
      "description": p.description || "",
      "timestamp": Utilities.formatDate(new Date(), "GMT+9", "yyyy-MM-dd HH:mm:ss")
    };
    targetSheet.appendRow(updatedHeaders.map(h => pathMap[h] !== undefined ? pathMap[h] : ""));
    return ContentService.createTextOutput(JSON.stringify({result: "success"})).setMimeType(ContentService.MimeType.JSON);
  }

  if (action === "UPDATE_LANDSCAPING_PLAN") {
    const plans = params.plans;
    if (!plans || !Array.isArray(plans)) return ContentService.createTextOutput(JSON.stringify({result: "error"})).setMimeType(ContentService.MimeType.JSON);
    targetSheet.clear();
    targetSheet.appendRow(["season", "months", "tasks"]);
    plans.forEach(p => targetSheet.appendRow([p.season, p.months, p.tasks]));
    return ContentService.createTextOutput(JSON.stringify({result: "success"})).setMimeType(ContentService.MimeType.JSON);
  }
  
  if (action === "DELETE_NOTICE") {
    const data = targetSheet.getDataRange().getValues();
    const idToDelete = String(params.id).trim();
    for (let i = 1; i < data.length; i++) {
        if (String(data[i][0]).trim() === idToDelete) {
            targetSheet.deleteRow(i + 1);
            break;
        }
    }
    return ContentService.createTextOutput(JSON.stringify({result: "success"})).setMimeType(ContentService.MimeType.JSON);
  }
  
  if (action === "NOTICE" || (params.category === "NOTICE" && action === "LOG")) {
    const val = params.value || {};
    const newId = "N" + Date.now();
    if (targetSheet.getLastRow() === 0) targetSheet.appendRow(["id", "title", "date", "isUrgent", "category", "content", "photoUrl", "fileUrl"]);
    let photoUrl = val.photoUrl || "";
    let fileUrl = val.fileUrl || "";
    if (val.photoData && val.photoName) photoUrl = uploadFile(val.photoData, val.photoName, val.photoType, "공지사항_사진");
    if (val.fileData && val.fileName) fileUrl = uploadFile(val.fileData, val.fileName, val.fileType, "공지사항_첨부");
    targetSheet.appendRow([newId, val.title || params.title, val.date || Utilities.formatDate(new Date(), "GMT+9", "yyyy-MM-dd"), val.isUrgent ? "true" : "false", val.category || "시설", val.content || "", photoUrl, fileUrl]);
    
    // 이메일 발송
    sendEmailNotifications("공지사항", val.title || params.title, val.content || "새로운 공지사항이 등록되었습니다.");
    
    return ContentService.createTextOutput(JSON.stringify({result: "success"})).setMimeType(ContentService.MimeType.JSON);
  }

  const data = targetSheet.getDataRange().getValues();
  if (!data || data.length === 0) return ContentService.createTextOutput(JSON.stringify({result: "error"})).setMimeType(ContentService.MimeType.JSON);
  const headers = data[0].map(h => String(h).trim()); 
  const idToUpdate = String(params.id).trim();
  
  let rowIndex = -1;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === idToUpdate) {
      rowIndex = i + 1;
      break;
    }
  }
  
  let updateMap = {};
  if (action === "UPDATE_POSITION" || action === "UPDATE_EQUIPMENT_POSITION") {
    updateMap = {"coordX": params.coordX, "coordY": params.coordY, "x": params.coordX, "y": params.coordY};
  } else if (action === "UPDATE_FACILITY_STATUS") {
    if (headers.indexOf("상태") === -1 && headers.indexOf("status") === -1) {
      targetSheet.getRange(1, headers.length + 1).setValue("상태");
      headers.push("상태");
    }
    updateMap = { "상태": params.status, "status": params.status };
  } else if (action === "UPDATE_BUILDING") {
    const info = params.info || {};
    let photoUrl = info.photoUrl || "";
    if (info.fileData && info.fileName) photoUrl = uploadFile(info.fileData, info.fileName, info.fileType, info.name || "건축물");
    
    // 기본 매핑 (정보 소실 방지)
    updateMap = {
      "id": idToUpdate,
      "name": info.name,
      "시설명": info.name,
      "구조": info.structure,
      "규모": info.floors,
      "연면적": info.area,
      "준공일": info.completionDate,
      "안전등급": info.safetyGrade,
      "최종안전진단일": info.lastSafetyCheck,
      "address": info.address,
      "valuation": info.valuation,
      "bookValue": info.bookValue,
      "usage": info.usage,
      "roofType": info.roofType,
      "heatingType": info.heatingType,
      "elevatorCount": info.elevatorCount,
      "exteriorFinish": info.exteriorFinish,
      "parkingCapacity": info.parkingCapacity,
      "floorPlanUrl": info.floorPlanUrl,
      "registrationTranscriptUrl": info.registrationTranscriptUrl,
      "buildingLedgerUrl": info.buildingLedgerUrl,
      "photoUrl": photoUrl,
      "사진": photoUrl,
      "상태": info.status,
      "status": info.status,
      "coordX": params.coordX || info.x,
      "coordY": params.coordY || info.y
    };
    // 추가 필드가 있을 경우 대비하여 전체 병합
    Object.keys(info).forEach(k => { if (updateMap[k] === undefined) updateMap[k] = info[k]; });
    
  } else if (action === "UPDATE_NOTICE") {
    const info = params.info || {};
    let photoUrl = info.photoUrl || "";
    let fileUrl = info.fileUrl || "";
    if (info.photoData && info.photoName) photoUrl = uploadFile(info.photoData, info.photoName, info.photoType, "공지사항_사진");
    if (info.fileData && info.fileName) fileUrl = uploadFile(info.fileData, info.fileName, info.fileType, "공지사항_첨부");
    
    updateMap = {
      "id": idToUpdate,
      "title": info.title,
      "category": info.category,
      "content": info.content,
      "isUrgent": info.isUrgent === true || info.isUrgent === "true" ? "true" : "false",
      "photoUrl": photoUrl || info.photoUrl,
      "fileUrl": fileUrl || info.fileUrl
    };
  } else if (action === "UPDATE_EQUIPMENT" || action === "ADD_EQUIPMENT") {
    const info = params.info || {};
    let photoUrl = info.photoUrl || "";
    if (info.fileData && info.fileName) photoUrl = uploadFile(info.fileData, info.fileName, info.fileType, info.name || "설비");
    
    updateMap = {
      "id": idToUpdate,
      "설비명": info.name,
      "설비위치": info.location,
      "관리주체": info.orgName,
      "설치일": info.installDate,
      "주요제원": info.specs,
      "관리주기": info.cycle,
      "사진": photoUrl,
      "photoUrl": photoUrl,
      "As업체": info.asCompany,
      "전화번호": info.asTel,
      "비고": info.remarks,
      "coordX": params.coordX || info.x,
      "coordY": params.coordY || info.y
    };
    Object.keys(info).forEach(k => { if (updateMap[k] === undefined) updateMap[k] = info[k]; });
    
    if (rowIndex === -1 && action === "ADD_EQUIPMENT") {
      targetSheet.appendRow(headers.map(h => updateMap[h] || ""));
      return ContentService.createTextOutput(JSON.stringify({result: "success"})).setMimeType(ContentService.MimeType.JSON);
    }
  } else if (action === "UPDATE_LOG") {
    const val = params.value || {};
    const fileUrl = (val.fileData || val.file?.data) 
      ? uploadFile(val.fileData || val.file?.data, val.fileName || val.file?.name, val.fileType || val.file?.type, params.org) 
      : val.fileUrl;
      
    let logSheetName = "log";
    if (params.category === "CONSTRUCTION") logSheetName = "공사관리";
    else if (params.category === "LANDSCAPING") logSheetName = "조경관리";
    else if (params.category === "WATER_QUALITY") logSheetName = "수질관리";
    else if (params.category === "CONSTRUCTION_RESULTS") logSheetName = "공사실적";
    
    let logSheet = ss.getSheetByName(logSheetName);
    if (!logSheet) return ContentService.createTextOutput(JSON.stringify({result: "error", message: "Sheet not found"})).setMimeType(ContentService.MimeType.JSON);
    
    const data = logSheet.getDataRange().getValues();
    const headers = data[0].map(h => String(h).trim());
    
    const idColIndex = headers.indexOf("id");
    const targetIdParam = String(params.id || val.id || "").trim();
    let targetRowIndex = -1;

    // 1. 고유 ID 우선 매칭
    if (idColIndex > -1 && targetIdParam) {
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][idColIndex] || "").trim() === targetIdParam) {
          targetRowIndex = i + 1;
          break;
        }
      }
    }

    // 2. 기존 데이터(ID 없음) 폴백 매칭
    if (targetRowIndex === -1) {
      for (let i = 1; i < data.length; i++) {
          const row = data[i];
          let match = false;
          
          const isMatch = (sheetVal, paramVal) => {
            if (!paramVal) return !sheetVal;
            let s = String(sheetVal || "").trim();
            let p = String(paramVal || "").trim();
            
            if (sheetVal instanceof Date) {
              s = Utilities.formatDate(sheetVal, "GMT+9", "yyyy-MM-dd");
            } else if (s.match(/^\d{4}-\d{2}-\d{2}/)) {
              s = s.substring(0, 10);
            }
            
            if (p.match(/^\d{4}-\d{2}-\d{2}/)) {
              p = p.substring(0, 10);
            }
            
            return s === p;
          };

          const originalTitle = params.originalTitle || params.title;
          const originalDate = params.originalDate || val.date;
          const originalOrg = params.originalOrg || params.org;
          
          if (params.category === "CONSTRUCTION_RESULTS") {
              const yearIndex = headers.indexOf("연도별");
              const titleIndex = headers.indexOf("사업명");
              if (yearIndex > -1 && titleIndex > -1 && isMatch(row[yearIndex], originalDate) && isMatch(row[titleIndex], originalTitle)) {
                  match = true;
              }
          } else if (params.category === "WATER_QUALITY") {
              const tankIndex = headers.indexOf("저수조 명");
              const dateIndex = headers.indexOf("날짜");
              if (tankIndex > -1 && dateIndex > -1 && isMatch(row[tankIndex], originalOrg) && isMatch(row[dateIndex], originalDate)) {
                  match = true;
              }
          } else {
              const orgIndex = headers.indexOf("대상 시설");
              const dateIndex = headers.indexOf("날짜 / 기간");
              const titleIndex = headers.indexOf("작업/공사명");
              if (orgIndex > -1 && dateIndex > -1 && titleIndex > -1 && 
                  isMatch(row[orgIndex], originalOrg) && 
                  isMatch(row[dateIndex], originalDate) && 
                  isMatch(row[titleIndex], originalTitle)) {
                  match = true;
              }
          }
          
          if (match) {
              targetRowIndex = i + 1;
              break;
          }
      }
    }
    
    if (targetRowIndex === -1) {
        return ContentService.createTextOutput(JSON.stringify({result: "error", message: "Matching record not found for update"})).setMimeType(ContentService.MimeType.JSON);
    }
    
    // Perform update
    let dataMap = {};
    if (params.category === "CONSTRUCTION") {
      dataMap = { "대상 시설": params.org, "날짜 / 기간": val.date || "", "작업/공사명": params.title || "", "담당자 / 업체": val.contractor || "", "첨부파일": fileUrl };
    } else if (params.category === "LANDSCAPING") {
      dataMap = { "대상 시설": params.org, "날짜 / 기간": val.date || "", "작업/공사명": params.title || "", "담당자 / 업체": val.contractor || "", "첨부파일": fileUrl };
    } else if (params.category === "WATER_QUALITY") {
      dataMap = { "저수조 명": params.org, "날짜": val.date || "", "pH": val.ph || "", "잔류염소": val.chlorine || "", "탁도": val.turbidity || "", "수온": val.temperature || "", "담당자": val.worker || "", "비고/청소내용": val.remarks || "", "첨부파일": fileUrl };
    } else if (params.category === "CONSTRUCTION_RESULTS") {
      dataMap = { "시설명": val.type || "", "연도별": val.year || "", "사업명": params.title || "", "사업량": val.amount || "", "공사업자": val.contractor || "", "주요내용": val.content || "", "예산액(설계)": val.budget || "", "계약액": val.contractPrice || "", "설계변경": val.designChange || "", "정산액": val.settlement || "", "비고": val.remarks || "", "첨부파일": fileUrl };
    }
    
    headers.forEach((h, colIdx) => {
        if (dataMap[h] !== undefined) {
            logSheet.getRange(targetRowIndex, colIdx + 1).setValue(dataMap[h]);
        } else if ((h === "첨부이미지" || h === "첨부" || h === "파일") && dataMap["첨부파일"] !== undefined) {
            logSheet.getRange(targetRowIndex, colIdx + 1).setValue(dataMap["첨부파일"]);
        }
    });
    
    return ContentService.createTextOutput(JSON.stringify({result: "success"})).setMimeType(ContentService.MimeType.JSON);
  } else if (action === "LOG") {
    const val = params.value || {};
    const recordId = params.id || val.id || ("REC-" + Date.now() + "-" + Math.floor(Math.random() * 1000));
    const fileUrl = uploadFile(val.fileData || val.file?.data, val.fileName || val.file?.name, val.fileType || val.file?.type, params.org);
    let logSheetName = "log";
    let headings = ["id", "timestamp", "org", "category", "title", "value"];
    
    // Define expected columns and data map based on category
    let dataMap = {};
    if (params.category === "CONSTRUCTION") {
      logSheetName = "공사관리";
      headings = ["id", "대상 시설", "날짜 / 기간", "작업/공사명", "담당자 / 업체", "첨부파일", "timestamp"];
      dataMap = {
        "id": recordId,
        "대상 시설": params.org,
        "날짜 / 기간": val.date || "",
        "작업/공사명": params.title || "",
        "담당자 / 업체": val.contractor || "",
        "첨부파일": fileUrl,
        "timestamp": Utilities.formatDate(new Date(), "GMT+9", "yyyy-MM-dd HH:mm:ss")
      };
    } else if (params.category === "LANDSCAPING") {
      logSheetName = "조경관리";
      headings = ["id", "대상 시설", "날짜 / 기간", "작업/공사명", "담당자 / 업체", "첨부파일", "timestamp"];
      dataMap = {
        "id": recordId,
        "대상 시설": params.org,
        "날짜 / 기간": val.date || "",
        "작업/공사명": params.title || "",
        "담당자 / 업체": val.contractor || "",
        "첨부파일": fileUrl,
        "timestamp": Utilities.formatDate(new Date(), "GMT+9", "yyyy-MM-dd HH:mm:ss")
      };
    } else if (params.category === "WATER_QUALITY") {
      logSheetName = "수질관리";
      headings = ["id", "저수조 명", "날짜", "pH", "잔류염소", "탁도", "수온", "담당자", "비고/청소내용", "첨부파일", "timestamp"];
      dataMap = {
        "id": recordId,
        "저수조 명": params.org,
        "날짜": val.date || "",
        "pH": val.ph || "",
        "잔류염소": val.chlorine || "",
        "탁도": val.turbidity || "",
        "수온": val.temperature || "",
        "담당자": val.worker || "",
        "비고/청소내용": val.remarks || "",
        "첨부파일": fileUrl,
        "timestamp": Utilities.formatDate(new Date(), "GMT+9", "yyyy-MM-dd HH:mm:ss")
      };
    } else if (params.category === "CONSTRUCTION_RESULTS") {
      logSheetName = "공사실적";
      headings = ["id", "시설명", "연도별", "사업명", "사업량", "공사업자", "주요내용", "예산액(설계)", "계약액", "설계변경", "정산액", "비고", "첨부파일", "timestamp"];
      dataMap = {
        "id": recordId,
        "시설명": val.type || "",
        "연도별": val.year || "",
        "사업명": params.title || "",
        "사업량": val.amount || "",
        "공사업자": val.contractor || "",
        "주요내용": val.content || "",
        "예산액(설계)": val.budget || "",
        "계약액": val.contractPrice || "",
        "설계변경": val.designChange || "",
        "정산액": val.settlement || "",
        "비고": val.remarks || "",
        "첨부파일": fileUrl,
        "timestamp": Utilities.formatDate(new Date(), "GMT+9", "yyyy-MM-dd HH:mm:ss")
      };
    } else {
      dataMap = {
        "id": recordId,
        "timestamp": Utilities.formatDate(new Date(), "GMT+9", "yyyy-MM-dd HH:mm:ss"),
        "org": params.org,
        "category": params.category,
        "title": params.title,
        "value": JSON.stringify(val)
      };

      if (params.category === "EMERGENCY_ALERT") {
        sendEmailNotifications("응급알림", params.title, val.message || "현장 확인 및 신속한 조치가 필요합니다.", params.org, val);
      }
    }
    
    let logSheet = ss.getSheetByName(logSheetName);
    if (!logSheet) {
      logSheet = ss.insertSheet(logSheetName);
      logSheet.appendRow(headings);
    }
    
    // Header Synchronization: Ensure all expected headers exist
    let currentHeaders = logSheet.getRange(1, 1, 1, Math.max(1, logSheet.getLastColumn())).getValues()[0].map(h => String(h).trim());
    
    headings.forEach(h => {
      let exists = currentHeaders.indexOf(h) !== -1;
      // Alias handling for attachment column
      if (h === "첨부파일" && !exists) {
        exists = (currentHeaders.indexOf("첨부이미지") !== -1 || currentHeaders.indexOf("첨부") !== -1 || currentHeaders.indexOf("파일") !== -1);
      }
      
      if (h && !exists) {
        logSheet.getRange(1, currentHeaders.length + 1).setValue(h);
        currentHeaders.push(h);
      }
    });

    // Prepare row data based on ACTUAL headers in the sheet to prevent column shift
    const rowData = currentHeaders.map(h => {
      if (dataMap[h] !== undefined) return dataMap[h];
      // Alias mapping for attachment column
      if ((h === "첨부이미지" || h === "첨부" || h === "파일") && dataMap["첨부파일"] !== undefined) {
        return dataMap["첨부파일"];
      }
      return "";
    });
    logSheet.appendRow(rowData);
    
    return ContentService.createTextOutput(JSON.stringify({result: "success"})).setMimeType(ContentService.MimeType.JSON);
  }

  if (rowIndex !== -1) {
    headers.forEach((header, colIdx) => { if (updateMap[header] !== undefined) targetSheet.getRange(rowIndex, colIdx + 1).setValue(updateMap[header]); });
  }
  return ContentService.createTextOutput(JSON.stringify({result: "success"})).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({result: "error", message: err.toString()})).setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Helper to send email notifications to all emails in column F of 'info' sheet
 */
function sendEmailNotifications(category, title, content, locationName, extraData) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const infoSheet = ss.getSheetByName("info");
    if (!infoSheet) return;

    const data = infoSheet.getDataRange().getValues();
    if (data.length < 2) return;

    // F열 (index 5) 에서 이메일 추출
    const emails = [];
    for (let i = 1; i < data.length; i++) {
        const email = String(data[i][5] || "").trim();
        if (email && email.indexOf("@") > -1) {
            emails.push(email);
        }
    }

    if (emails.length === 0) return;

    const appUrl = "https://brsisul.vercel.app";
    const isEmergency = (category === "응급알림" || category === "EMERGENCY_ALERT");
    
    const extra = extraData || {};
    const facilityName = extra.facilityName || locationName || "시설물";
    const detailLocation = extra.detailLocation || "";
    const locationFull = extra.locationFull || (detailLocation ? (facilityName + " (" + detailLocation + ")") : facilityName);
    const categoryName = extra.category || "긴급 상황";
    const facilityId = extra.facilityId || "";
    const usage = extra.usage || "";
    const floors = extra.floors || "";
    const timestamp = extra.timestamp || Utilities.formatDate(new Date(), "GMT+9", "yyyy-MM-dd HH:mm:ss");
    
    // Direct URL to building view if facilityId is present
    const directFacilityUrl = facilityId ? (appUrl + "#building?id=" + facilityId) : appUrl;

    let subject = "";
    let htmlBody = "";
    let plainBody = "";

    if (isEmergency) {
      subject = "[보령학사 긴급알림] [발생위치: " + locationFull + "] [" + categoryName + "] 상황 전파";
      
      htmlBody = `
      <div style="font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #fda4af; border-radius: 16px; overflow: hidden; background-color: #ffffff;">
        <!-- Emergency Banner Header -->
        <div style="background-color: #e11d48; padding: 28px 20px; text-align: center;">
          <span style="display: inline-block; background-color: rgba(255,255,255,0.25); color: #ffffff; padding: 4px 14px; border-radius: 9999px; font-size: 11px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase; margin-bottom: 8px;">EMERGENCY ALERT</span>
          <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px;">[긴급] 보령학사 시설물 응급 상황 전파</h1>
        </div>

        <div style="padding: 32px 26px;">
          <!-- Location & Summary Box -->
          <div style="background-color: #fff1f2; border: 2px solid #fecdd3; border-radius: 14px; padding: 20px; margin-bottom: 24px;">
            <div style="margin-bottom: 14px; padding-bottom: 10px; border-bottom: 1px dashed #f43f5e;">
              <span style="background-color: #e11d48; color: #ffffff; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 800; margin-right: 8px; display: inline-block;">발생 장소</span>
              <strong style="color: #881337; font-size: 18px; font-weight: 800;">${locationFull}</strong>
            </div>

            <table style="width: 100%; border-collapse: collapse; font-size: 13.5px; color: #334155;">
              <tr>
                <td style="padding: 6px 0; font-weight: 700; width: 90px; color: #64748b;">대상 시설:</td>
                <td style="padding: 6px 0; font-weight: 700; color: #1e293b;">${facilityName} ${facilityId ? ('<span style="color:#94a3b8; font-size:12px; font-weight:normal;">(ID: ' + facilityId + ')</span>') : ''}</td>
              </tr>
              ${detailLocation ? `
              <tr>
                <td style="padding: 6px 0; font-weight: 700; color: #64748b;">세부 위치:</td>
                <td style="padding: 6px 0; font-weight: 800; color: #e11d48;">${detailLocation}</td>
              </tr>` : ''}
              <tr>
                <td style="padding: 6px 0; font-weight: 700; color: #64748b;">상황 구분:</td>
                <td style="padding: 6px 0;"><span style="background-color: #fee2e2; color: #b91c1c; padding: 3px 8px; border-radius: 4px; font-weight: 800; font-size: 12px; display: inline-block;">${categoryName}</span></td>
              </tr>
              ${usage ? `
              <tr>
                <td style="padding: 6px 0; font-weight: 700; color: #64748b;">시설 정보:</td>
                <td style="padding: 6px 0; color: #475569;">${usage} ${floors ? ('/ ' + floors) : ''}</td>
              </tr>` : ''}
              <tr>
                <td style="padding: 6px 0; font-weight: 700; color: #64748b;">전파 시각:</td>
                <td style="padding: 6px 0; color: #475569;">${timestamp}</td>
              </tr>
            </table>
          </div>

          <!-- Detailed Content -->
          <div style="margin-bottom: 26px; background-color: #f8fafc; padding: 20px; border-radius: 12px; border-left: 4px solid #e11d48;">
            <p style="color: #64748b; font-size: 13px; font-weight: 700; margin: 0 0 8px 0; text-transform: uppercase; letter-spacing: 0.5px;">현장 상황 및 조치 요구사항</p>
            <div style="color: #1e293b; font-size: 15px; line-height: 1.6; white-space: pre-wrap; font-weight: 500;">${content}</div>
          </div>

          <!-- Action Buttons -->
          <div style="text-align: center; margin-top: 30px;">
            <a href="${directFacilityUrl}" style="display: inline-block; background-color: #e11d48; color: #ffffff; padding: 15px 26px; border-radius: 12px; text-decoration: none; font-weight: 800; font-size: 14.5px; margin: 4px; box-shadow: 0 4px 6px -1px rgba(225, 29, 72, 0.25);">발생 위치 조감도/상세 바로가기</a>
            <a href="${appUrl}" style="display: inline-block; background-color: #334155; color: #ffffff; padding: 15px 22px; border-radius: 12px; text-decoration: none; font-weight: 700; font-size: 14.5px; margin: 4px;">시스템 홈 바로가기</a>
          </div>
        </div>

        <!-- Footer -->
        <div style="background-color: #f1f5f9; padding: 18px; text-align: center; border-top: 1px solid #e2e8f0;">
          <p style="color: #64748b; font-size: 12px; margin: 0; font-weight: 500;">본 메일은 보령학사 시설물 통합관리 시스템의 응급상황 알림망을 통해 자동 발송되었습니다.</p>
          <p style="color: #94a3b8; font-size: 11px; margin: 4px 0 0 0;">발송일시: ${timestamp}</p>
        </div>
      </div>
      `;

      plainBody = `
[보령학사 긴급알림]
발생위치: ${locationFull}
상황구분: ${categoryName}
전파시각: ${timestamp}

[상세 내용]
${content}

[발생 위치 조감도/도면 확인 바로가기]
${directFacilityUrl}
      `;

    } else {
      subject = `[보령학사 시설물 알림] ${category}: ${title}`;
      
      htmlBody = `
      <div style="font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background-color: #ffffff;">
        <div style="background-color: #2563eb; padding: 28px 20px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px;">[공지] 보령학사 시설물 공지사항 알림</h1>
        </div>
        <div style="padding: 36px 28px;">
          <div style="margin-bottom: 24px;">
            <p style="color: #64748b; font-size: 13px; font-weight: 600; margin-bottom: 6px; text-transform: uppercase;">알림 제목</p>
            <h2 style="color: #1e293b; font-size: 19px; font-weight: 800; margin: 0; line-height: 1.4;">${title}</h2>
          </div>
          
          <div style="margin-bottom: 28px; background-color: #f8fafc; padding: 22px; border-radius: 12px; border-left: 4px solid #2563eb;">
            <p style="color: #64748b; font-size: 13px; font-weight: 600; margin-bottom: 6px; text-transform: uppercase;">상세 내용</p>
            <div style="color: #334155; font-size: 15px; line-height: 1.6; white-space: pre-wrap;">${content}</div>
          </div>
          
          <div style="text-align: center; margin-top: 32px;">
            <a href="${appUrl}" style="display: inline-block; background-color: #2563eb; color: #ffffff; padding: 15px 28px; border-radius: 12px; text-decoration: none; font-weight: 800; font-size: 15px; box-shadow: 0 4px 6px -1px rgba(37, 99, 235, 0.2);">시설물 관리 시스템 바로가기</a>
          </div>
        </div>
        <div style="background-color: #f1f5f9; padding: 18px; text-align: center; border-top: 1px solid #e2e8f0;">
          <p style="color: #94a3b8; font-size: 12px; margin: 0;">본 메일은 보령학사 시설물 통합관리 시스템에서 자동으로 발송되었습니다.</p>
          <p style="color: #94a3b8; font-size: 11px; margin: 4px 0 0 0;">발송일시: ${new Date().toLocaleString('ko-KR')}</p>
        </div>
      </div>
      `;

      plainBody = `
[보령학사 시설물 알림] 공지사항 알림

제목: ${title}
내용: ${content}

발송일시: ${new Date().toLocaleString('ko-KR')}

아래 링크를 클릭하여 시스템에서 상세 내용을 확인하세요.
${appUrl}
      `;
    }

    GmailApp.sendEmail(emails.join(","), subject, plainBody, {
      htmlBody: htmlBody
    });
    
    console.log(`Sent notification for ${category} to ${emails.length} recipients.`);
  } catch (err) {
    console.error("Email notification error: " + err.toString());
  }
}

/**
 * [시간 기반 트리거용] 매일 오전 9시 정기/법정 점검 D-Day 사전 알림 발송
 * Apps Script 에디터 -> 트리거(시계 아이콘) -> sendDailyInspectionReminders 매일 오전 9시~10시 등록
 */
function sendDailyInspectionReminders() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const infoSheet = ss.getSheetByName("info");
    if (!infoSheet) return;
    const infoData = infoSheet.getDataRange().getValues();
    const emails = [];
    for (let i = 1; i < infoData.length; i++) {
      const email = String(infoData[i][5] || "").trim();
      if (email && email.indexOf("@") > -1) emails.push(email);
    }
    if (emails.length === 0) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const alerts = [];

    // 1. 차량 차기검사일 (14일 이내 또는 초과)
    const vehicleSheet = ss.getSheetByName("차량현황");
    if (vehicleSheet && vehicleSheet.getLastRow() > 1) {
      const vData = vehicleSheet.getDataRange().getValues();
      const vHeaders = vData[0].map(h => String(h).trim());
      const plateIdx = vHeaders.indexOf("차량번호");
      const modelIdx = vHeaders.indexOf("차종") > -1 ? vHeaders.indexOf("차종") : vHeaders.indexOf("모델/차종");
      const nextIdx = vHeaders.indexOf("차기검사");
      if (nextIdx > -1) {
        for (let i = 1; i < vData.length; i++) {
          const rawDate = vData[i][nextIdx];
          if (!rawDate) continue;
          const d = new Date(rawDate);
          if (isNaN(d.getTime())) continue;
          d.setHours(0, 0, 0, 0);
          const diffDays = Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays <= 14) {
            const label = diffDays < 0 ? (`만료 ${Math.abs(diffDays)}일 경과`) : (diffDays === 0 ? "오늘 만료" : `D-${diffDays}`);
            alerts.push(`[차량검사/${label}] ${vData[i][plateIdx] || ""} (${modelIdx > -1 ? vData[i][modelIdx] : ""}) - 예정일: ${Utilities.formatDate(d, "GMT+9", "yyyy-MM-dd")}`);
          }
        }
      }
    }

    // 2. 건축물 안전진단 (최종진단일 기준 335일 이상 경과)
    const bldSheet = ss.getSheetByName("건축물관리");
    if (bldSheet && bldSheet.getLastRow() > 1) {
      const bData = bldSheet.getDataRange().getValues();
      const bHeaders = bData[0].map(h => String(h).trim());
      const nameIdx = bHeaders.indexOf("name") > -1 ? bHeaders.indexOf("name") : bHeaders.indexOf("시설명");
      const checkIdx = bHeaders.indexOf("최종안전진단일") > -1 ? bHeaders.indexOf("최종안전진단일") : bHeaders.indexOf("lastSafetyCheck");
      if (checkIdx > -1 && nameIdx > -1) {
        for (let i = 1; i < bData.length; i++) {
          const rawDate = bData[i][checkIdx];
          if (!rawDate) continue;
          const d = new Date(rawDate);
          if (isNaN(d.getTime())) continue;
          const elapsed = Math.floor((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
          if (elapsed >= 335) {
            alerts.push(`[건축물 안전진단] ${bData[i][nameIdx]} - 최종진단 후 ${elapsed}일 경과`);
          }
        }
      }
    }

    // 3. 저수조 반기 청소/점검 도래 (165일 이상 경과)
    const waterSheet = ss.getSheetByName("수질관리");
    if (waterSheet && waterSheet.getLastRow() > 1) {
      const wData = waterSheet.getDataRange().getValues();
      const wHeaders = wData[0].map(h => String(h).trim());
      const tankIdx = wHeaders.indexOf("저수조 명");
      const dateIdx = wHeaders.indexOf("날짜");
      if (tankIdx > -1 && dateIdx > -1) {
        const latestByTank = {};
        for (let i = 1; i < wData.length; i++) {
          const tank = String(wData[i][tankIdx] || "").trim();
          const d = new Date(wData[i][dateIdx]);
          if (!tank || isNaN(d.getTime())) continue;
          if (!latestByTank[tank] || d.getTime() > latestByTank[tank].getTime()) {
            latestByTank[tank] = d;
          }
        }
        Object.keys(latestByTank).forEach(tank => {
          const elapsed = Math.floor((today.getTime() - latestByTank[tank].getTime()) / (1000 * 60 * 60 * 24));
          if (elapsed >= 165) {
            alerts.push(`[저수조 점검/청소] ${tank} - 최종 기록 후 ${elapsed}일 경과`);
          }
        });
      }
    }

    if (alerts.length === 0) return;

    const dateStr = Utilities.formatDate(today, "GMT+9", "yyyy-MM-dd");
    const subject = `[보령학사 예방점검 알림] ${dateStr} 점검 도래 및 기한 임박 ${alerts.length}건`;
    const listHtml = alerts.map(item => `<li style="padding: 8px 0; border-bottom: 1px solid #e2e8f0; color: #1e293b; font-size: 14px;">${item}</li>`).join("");
    const htmlBody = `
      <div style="font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 16px; overflow: hidden; background: #ffffff;">
        <div style="background: #0f172a; padding: 24px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 20px;">[정기] 보령학사 시설·차량·수질 점검 알림</h1>
        </div>
        <div style="padding: 28px;">
          <p style="color: #475569; font-size: 14px; margin-top: 0;">금일(${dateStr}) 기준 점검 주기가 도래했거나 기한이 임박한 항목입니다.</p>
          <ul style="list-style: none; padding: 0; margin: 16px 0 24px 0;">${listHtml}</ul>
          <div style="text-align: center;">
            <a href="https://brsisul.vercel.app" style="display: inline-block; background: #2563eb; color: #ffffff; padding: 12px 24px; border-radius: 10px; text-decoration: none; font-weight: 700;">통합관리 시스템 바로가기</a>
          </div>
        </div>
      </div>
    `;
    const plainBody = `[보령학사 예방점검 알림 - ${dateStr}]\n\n` + alerts.join("\n");

    GmailApp.sendEmail(emails.join(","), subject, plainBody, { htmlBody });
  } catch (err) {
    console.error("Daily reminder error: " + err.toString());
  }
}
