# noroon-be

## 🛠 Stack

| **역할** | **종류** |
| --- | --- |
| Framework | <img src="https://img.shields.io/badge/Nest%20JS-E0234E?style=for-the-badge&logo=NestJS&logoColor=white" /> |
| Programming Language | <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" /> |
| Package Manager | <img src="https://img.shields.io/badge/Yarn-2C8EBB?style=for-the-badge&logo=yarn&logoColor=white" /> |
| ORM | <img src="https://img.shields.io/badge/Type%20ORM-FE0803?style=for-the-badge&logo=TypeORM&logoColor=white" /> |
| Database | <img src="https://img.shields.io/badge/MySQL-4479A1?style=for-the-badge&logo=MySQL&logoColor=white" /> |
| Validation | <img src="https://img.shields.io/badge/class--validator-0F9D58?style=for-the-badge" /> |
| Formatting | <img src="https://img.shields.io/badge/ESLint-4B32C3?style=for-the-badge&logo=eslint&logoColor=white" /> <img src="https://img.shields.io/badge/Prettier-000000?style=for-the-badge&logo=prettier&logoColor=F7B93E" /> |
| Docs | <img src="https://img.shields.io/badge/Swagger-85EA2D?style=for-the-badge&logo=Swagger&logoColor=black" /> |
| CI/CD | <img src="https://img.shields.io/badge/GitHub%20Actions-2088FF?style=for-the-badge&logo=GitHubActions&logoColor=white" /> |

<br>

## 🔗 Git Convention

### 💫 Git Flow

```bash
- main ← 배포 브랜치
- develop ← 개발 브랜치
- feat/#이슈번호/기능명 ← 작업 브랜치
```

- 작업 전 GitHub Issue를 생성하고 작업 브랜치를 생성합니다.
- 기능 개발 및 수정은 작업 브랜치에서 진행합니다.
- 작업 완료 후 `develop` 브랜치로 PR을 생성합니다.
- 코드 리뷰 완료 후 `develop` 브랜치에 Merge합니다.
- 배포 시 `develop` 브랜치를 `main`에 Merge합니다.
- `main` 브랜치에 직접 Push하지 않습니다.

<br>

### 🔥 Commit Message

작업 단위를 세분화하여 커밋을 구분하고, 아래 컨벤션을 준수합니다.

| **Emoji** | **Type** | **Description** |
| --- | --- | --- |
| 🎉 | Init | 프로젝트 초기 설정 |
| 🔧 | Setting | 환경 설정 |
| ✨ | Feat | 기능 추가 |
| 🐛 | Fix | 버그 수정 |
| ♻️ | Refactor | 리팩토링 |
| 📝 | Docs | 문서 수정 |
| 💡 | Add | 파일 추가 |
| 🔥 | Del | 파일 삭제 |
| 🚚 | Mod | 구조 변경 |
| 🚀 | Deploy | 배포 관련 작업 |

**Commit Message Format**

```bash
커밋유형: 설명 (#이슈번호)
```

**Example**

```bash
✨ Feat : 지역 비교 API 구현 (#12)
🐛 Fix : 지역 상세 조회 오류 수정 (#15)
♻️ Refactor : 지역 데이터 조회 로직 개선 (#18)
```

<br>

## 📝 Code Convention

### 1️⃣ 폴더 구조 원칙

- NestJS의 기본 모듈 단위 구조를 유지합니다.
- 기능 단위로 모듈을 분리하여 관리합니다.

```text
module/
 ┣ module.controller.ts
 ┣ module.service.ts
 ┣ module.module.ts
 ┣ dto/
 ┗ entities/
```

### 2️⃣ Naming Rules

**파일 네이밍**
- `kebab-case` 사용

```text
create-user.dto.ts
user.entity.ts
user.service.ts
```

**클래스 네이밍**
- `PascalCase` 사용
- DTO는 기능 및 목적이 명확하게 드러나도록 작성합니다.

```typescript
CreateUserDto
UpdateTweetDto
LoginResponseDto
```

### 3️⃣ DTO 중심 설계

- Controller에서 Raw Body를 직접 사용하지 않습니다.
- 모든 요청 데이터는 DTO를 통해 전달합니다.
- `any` 타입 사용을 지양하고 명확한 타입을 지정합니다.

```typescript
// Bad
@Post()
create(@Body() body: any) {}

// Good
@Post()
create(@Body() dto: CreateTweetDto) {}
```

### 4️⃣ Validation 규칙

- 모든 DTO 필드에 `class-validator`를 적용합니다.
- 요청 데이터의 타입 및 필수 여부를 검증합니다.

```typescript
@IsString()
@IsNotEmpty()
content: string;
```

### 5️⃣ 코드 스타일

- ESLint와 Prettier를 사용하여 코드 스타일을 통일합니다.
- 줄바꿈은 LF로 설정합니다.
- VSCode의 Format On Save 사용을 권장합니다.

<br>

## 📚 Swagger Docs Convention

### 1️⃣ DTO 규칙

- 모든 DTO 필드에 `@ApiProperty` 또는 `@ApiPropertyOptional`을 작성합니다.
- 각 필드에 `example`, `description`을 명시합니다.
- 선택적(Optional) 필드는 `@ApiPropertyOptional`로 구분합니다.

```typescript
import { ApiProperty } from '@nestjs/swagger';

export class CreateTweetDto {
  @ApiProperty({
    example: 'hello world',
    description: '트윗 내용',
  })
  content: string;
}
```

### 2️⃣ Controller 규칙

- 모든 Controller에 `@ApiTags`를 작성합니다.

```typescript
@ApiTags('tweets')
@Controller('tweets')
export class TweetController {}
```

### 3️⃣ Endpoint 규칙

- 모든 Endpoint에 `@ApiOperation`을 사용하여 API 설명을 작성합니다.

```typescript
@ApiOperation({ summary: '트윗 생성' })
@Post()
create() {}
```

### 4️⃣ API 문서화

- 모든 API는 Swagger를 통해 확인할 수 있도록 작성합니다.
- API 구현 완료 후 Swagger에서 요청 및 응답 형식을 확인합니다.

**Swagger 접속 주소**

```text
http://localhost:4000/api-docs
```

<br>

## 🧪 Test & Stability

- ESLint 검사 통과를 기본 원칙으로 합니다.
- DTO에 Validation을 적용합니다.
- `any` 타입 사용을 지양합니다.
- 불필요한 `console.log`는 커밋하지 않습니다.
- API 구현 및 수정 후 정상 응답 여부를 확인합니다.

<br>

## 🚀 Getting Started

### 1️⃣ Install Dependencies

```bash
nvm use
yarn install
```

### 2️⃣ Environment Variables

`.env.example` 파일을 참고하여 `.env` 파일을 생성하고 필요한 환경 변수를 설정합니다.

```bash
cp .env.example .env
```

### 3️⃣ Run Development Server

```bash
yarn start:dev
```

### 4️⃣ Swagger

서버 실행 후 아래 주소에서 API 명세를 확인할 수 있습니다.

```text
http://localhost:4000/api-docs
```
