import Foundation
import Combine
struct ArenaSite: Identifiable, Codable, Hashable { var id = UUID().uuidString; var name: String; var url: String }
final class ArenaModel: ObservableObject {
 @Published var sites:[ArenaSite]=[]; @Published var selected:String?; @Published var zoom:[String:Double]=[:]
 init(){ loadSites() }
 func loadSites(){ guard let u=Bundle.main.url(forResource:"sites",withExtension:"json"),let d=try? Data(contentsOf:u) else{return}; let dec=JSONDecoder(); if let a=try? dec.decode([ArenaSite].self,from:d){sites=a;return}; struct E:Decodable{let sites:[ArenaSite]}; if let e=try? dec.decode(E.self,from:d){sites=e.sites} }
 func site(_ id:String)->ArenaSite?{sites.first{$0.id==id}}
}
